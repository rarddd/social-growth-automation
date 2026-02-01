/**
 * Auto-Like Mentions
 * Automatically likes mentions within 60 seconds of detection
 * 
 * US-010: Auto-like for mentions
 */

import { getMentions, likeTweet, type Mention, type LikeResponse } from './client.js';
import { readJSON, writeJSON } from '../core/storage.js';
import { getConfig } from '../core/config.js';

const STATE_FILE = 'data/autolike-state.json';
const LOG_FILE = 'data/autolike-log.json';

interface AutoLikeState {
  lastMentionId: string | null;
  likedTweetIds: Set<string>;
  hourlyLikes: { timestamp: number; count: number }[];
}

interface AutoLikeLogEntry {
  tweetId: string;
  authorHandle: string;
  likedAt: string;
  success: boolean;
  error?: string;
}

interface AutoLikeLog {
  entries: AutoLikeLogEntry[];
}

// In-memory state for rate limiting
let hourlyLikeTimestamps: number[] = [];

/**
 * Check if we're within rate limits (100 likes/hour)
 */
function canLike(): boolean {
  const config = getConfig();
  const maxLikesPerHour = config.rate_limits?.likes_per_hour ?? 100;
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  
  // Clean up old timestamps
  hourlyLikeTimestamps = hourlyLikeTimestamps.filter(ts => ts > oneHourAgo);
  
  return hourlyLikeTimestamps.length < maxLikesPerHour;
}

/**
 * Record a like for rate limiting
 */
function recordLike(): void {
  hourlyLikeTimestamps.push(Date.now());
}

/**
 * Get current rate limit status
 */
export function getRateLimitStatus(): { used: number; remaining: number; resetsIn: number } {
  const config = getConfig();
  const maxLikesPerHour = config.rate_limits?.likes_per_hour ?? 100;
  const oneHourAgo = Date.now() - 60 * 60 * 1000;
  
  hourlyLikeTimestamps = hourlyLikeTimestamps.filter(ts => ts > oneHourAgo);
  
  const oldest = hourlyLikeTimestamps[0];
  const resetsIn = oldest ? Math.max(0, oldest + 60 * 60 * 1000 - Date.now()) : 0;
  
  return {
    used: hourlyLikeTimestamps.length,
    remaining: Math.max(0, maxLikesPerHour - hourlyLikeTimestamps.length),
    resetsIn
  };
}

/**
 * Load persisted state
 */
async function loadState(): Promise<{ lastMentionId: string | null; likedTweetIds: string[] }> {
  const state = await readJSON<{ lastMentionId: string | null; likedTweetIds: string[] }>(STATE_FILE);
  return state ?? { lastMentionId: null, likedTweetIds: [] };
}

/**
 * Save state to disk
 */
async function saveState(lastMentionId: string | null, likedTweetIds: string[]): Promise<void> {
  await writeJSON(STATE_FILE, { lastMentionId, likedTweetIds });
}

/**
 * Log an auto-like event
 */
async function logAutoLike(entry: AutoLikeLogEntry): Promise<void> {
  const log = await readJSON<AutoLikeLog>(LOG_FILE) ?? { entries: [] };
  
  // Keep last 1000 entries
  if (log.entries.length >= 1000) {
    log.entries = log.entries.slice(-999);
  }
  
  log.entries.push(entry);
  await writeJSON(LOG_FILE, log);
}

/**
 * Process a single mention for auto-liking
 */
async function processMention(
  mention: Mention,
  likedSet: Set<string>
): Promise<LikeResponse | null> {
  // Skip if already liked
  if (likedSet.has(mention.id)) {
    return null;
  }
  
  // Check rate limit
  if (!canLike()) {
    const status = getRateLimitStatus();
    console.log(`[autolike] Rate limit reached. Resets in ${Math.ceil(status.resetsIn / 60000)}m`);
    return null;
  }
  
  // Like the tweet
  const result = await likeTweet(mention.id);
  
  // Log the result
  const logEntry: AutoLikeLogEntry = {
    tweetId: mention.id,
    authorHandle: mention.authorHandle,
    likedAt: new Date().toISOString(),
    success: result.success,
    error: result.error
  };
  await logAutoLike(logEntry);
  
  if (result.success) {
    recordLike();
    likedSet.add(mention.id);
    console.log(`[autolike] Liked mention ${mention.id} from @${mention.authorHandle}`);
  } else {
    console.error(`[autolike] Failed to like ${mention.id}: ${result.error}`);
  }
  
  return result;
}

/**
 * Auto-like new mentions
 * Call this periodically (recommended: every 30-60 seconds)
 * 
 * @returns Summary of auto-like actions taken
 */
export async function autoLikeMentions(): Promise<{
  processed: number;
  liked: number;
  skipped: number;
  errors: number;
  rateLimited: boolean;
}> {
  const config = getConfig();
  
  // Check if auto-like is enabled
  if (!config.platforms?.x?.auto_like_mentions) {
    return { processed: 0, liked: 0, skipped: 0, errors: 0, rateLimited: false };
  }
  
  // Load persisted state
  const state = await loadState();
  const likedSet = new Set(state.likedTweetIds);
  
  // Fetch new mentions since last check
  const mentionsResponse = await getMentions(state.lastMentionId ?? undefined);
  const mentions = mentionsResponse.mentions;
  
  if (!mentionsResponse.success || mentions.length === 0) {
    return { processed: 0, liked: 0, skipped: 0, errors: 0, rateLimited: false };
  }
  
  let liked = 0;
  let skipped = 0;
  let errors = 0;
  let rateLimited = false;
  
  // Process mentions (newest first, so we process in chronological order)
  const sortedMentions = [...mentions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
  );
  
  for (const mention of sortedMentions) {
    // Check if mention is within 60 second window for immediate like
    const mentionAge = Date.now() - new Date(mention.createdAt).getTime();
    if (mentionAge > 60 * 1000) {
      // Still like older mentions, just note they're outside the window
      console.log(`[autolike] Mention ${mention.id} is ${Math.round(mentionAge / 1000)}s old`);
    }
    
    if (likedSet.has(mention.id)) {
      skipped++;
      continue;
    }
    
    if (!canLike()) {
      rateLimited = true;
      break;
    }
    
    const result = await processMention(mention, likedSet);
    
    if (result === null) {
      skipped++;
    } else if (result.success) {
      liked++;
    } else {
      errors++;
    }
    
    // Small delay between likes to be respectful
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  
  // Update last mention ID to the newest
  const newestMention = mentions.reduce((a, b) => 
    new Date(a.createdAt) > new Date(b.createdAt) ? a : b
  );
  
  // Keep only last 10000 liked IDs to prevent unbounded growth
  const likedArray = Array.from(likedSet);
  const trimmedLikedArray = likedArray.slice(-10000);
  
  await saveState(newestMention.id, trimmedLikedArray);
  
  return {
    processed: mentions.length,
    liked,
    skipped,
    errors,
    rateLimited
  };
}

/**
 * Get auto-like statistics
 */
export async function getAutoLikeStats(): Promise<{
  totalLiked: number;
  last24h: number;
  lastLikeAt: string | null;
  rateLimit: ReturnType<typeof getRateLimitStatus>;
}> {
  const log = await readJSON<AutoLikeLog>(LOG_FILE) ?? { entries: [] };
  const now = Date.now();
  const oneDayAgo = now - 24 * 60 * 60 * 1000;
  
  const successfulEntries = log.entries.filter(e => e.success);
  const last24hEntries = successfulEntries.filter(
    e => new Date(e.likedAt).getTime() > oneDayAgo
  );
  
  const lastEntry = successfulEntries[successfulEntries.length - 1];
  
  return {
    totalLiked: successfulEntries.length,
    last24h: last24hEntries.length,
    lastLikeAt: lastEntry?.likedAt ?? null,
    rateLimit: getRateLimitStatus()
  };
}
