import { getConfig } from '../core/config.js';
import { readJSON, writeJSON } from '../core/storage.js';

// Types
export type MentionClassification = 'praise' | 'support_question' | 'criticism' | 'other';

export interface Mention {
  id: string;
  authorId: string;
  authorHandle: string;
  text: string;
  createdAt: string;
  inReplyToId?: string;
  classification: MentionClassification;
}

interface SeenMentions {
  ids: string[];
  lastPollAt: string;
}

const SEEN_MENTIONS_PATH = 'data/x/seen-mentions.json';
const MAX_SEEN_IDS = 10000; // Prevent unbounded growth

// Classification keywords
const PRAISE_PATTERNS = [
  /\b(love|amazing|awesome|great|fantastic|incredible|thank|thanks|congrats|congratulations|brilliant|excellent|best|perfect|beautiful|impressive)\b/i,
  /🔥|❤️|💯|🙌|👏|🎉|💪|⭐/,
];

const SUPPORT_QUESTION_PATTERNS = [
  /\b(how|what|when|where|why|can you|could you|help|issue|problem|bug|error|not working|broken|stuck|confused)\b/i,
  /\?$/,
  /\b(support|assist|guide|explain|tutorial)\b/i,
];

const CRITICISM_PATTERNS = [
  /\b(hate|terrible|awful|worst|bad|sucks|disappointed|disappointing|frustrating|useless|scam|fraud|fake|trash|garbage)\b/i,
  /\b(never|won't|wouldn't|can't believe|unacceptable)\b.*\b(use|buy|recommend|trust)\b/i,
  /👎|💩|🤮|😡|😤/,
];

/**
 * Classify a mention based on its text content
 */
export function classifyMention(text: string): MentionClassification {
  const normalized = text.toLowerCase();
  
  // Check criticism first (higher priority for negative sentiment)
  for (const pattern of CRITICISM_PATTERNS) {
    if (pattern.test(text)) {
      return 'criticism';
    }
  }
  
  // Check support questions
  for (const pattern of SUPPORT_QUESTION_PATTERNS) {
    if (pattern.test(text)) {
      return 'support_question';
    }
  }
  
  // Check praise
  for (const pattern of PRAISE_PATTERNS) {
    if (pattern.test(text)) {
      return 'praise';
    }
  }
  
  return 'other';
}

/**
 * Load seen mention IDs
 */
async function getSeenMentions(): Promise<SeenMentions> {
  const data = await readJSON<SeenMentions>(SEEN_MENTIONS_PATH);
  return data ?? { ids: [], lastPollAt: new Date(0).toISOString() };
}

/**
 * Save seen mention IDs (with rotation to prevent unbounded growth)
 */
async function saveSeenMentions(mentions: SeenMentions): Promise<void> {
  // Keep only the most recent IDs
  const trimmed: SeenMentions = {
    ...mentions,
    ids: mentions.ids.slice(-MAX_SEEN_IDS),
  };
  await writeJSON(SEEN_MENTIONS_PATH, trimmed);
}

/**
 * Mark mention IDs as seen
 */
async function markAsSeen(ids: string[]): Promise<void> {
  const seen = await getSeenMentions();
  const newIds = ids.filter(id => !seen.ids.includes(id));
  if (newIds.length > 0) {
    seen.ids.push(...newIds);
    seen.lastPollAt = new Date().toISOString();
    await saveSeenMentions(seen);
  }
}

/**
 * Check if a mention has been seen before
 */
async function isSeen(id: string): Promise<boolean> {
  const seen = await getSeenMentions();
  return seen.ids.includes(id);
}

/**
 * Fetch mentions from X API (stub - to be implemented with actual API)
 * This would use the X API v2 mentions timeline endpoint
 */
async function fetchMentionsFromAPI(): Promise<Array<{
  id: string;
  authorId: string;
  authorHandle: string;
  text: string;
  createdAt: string;
  inReplyToId?: string;
}>> {
  // TODO: Implement actual X API call
  // GET /2/users/:id/mentions
  // Requires OAuth 2.0 User Context with tweet.read and users.read scopes
  
  // Placeholder - returns empty array until API integration is complete
  return [];
}

export interface PollResult {
  newMentions: Mention[];
  totalFetched: number;
  pollIntervalMs: number;
}

/**
 * Poll for new mentions
 * Returns only unseen mentions with classifications
 */
export async function pollMentions(): Promise<PollResult> {
  const config = getConfig();
  const pollIntervalMs = (config.rate_limits.mentions_poll_interval_minutes ?? 5) * 60 * 1000;
  
  // Fetch from API
  const rawMentions = await fetchMentionsFromAPI();
  
  // Get seen mentions
  const seen = await getSeenMentions();
  const seenSet = new Set(seen.ids);
  
  // Filter to new mentions only
  const newRawMentions = rawMentions.filter(m => !seenSet.has(m.id));
  
  // Classify each mention
  const newMentions: Mention[] = newRawMentions.map(m => ({
    ...m,
    classification: classifyMention(m.text),
  }));
  
  // Mark as seen
  if (newMentions.length > 0) {
    await markAsSeen(newMentions.map(m => m.id));
  }
  
  return {
    newMentions,
    totalFetched: rawMentions.length,
    pollIntervalMs,
  };
}

/**
 * Start continuous mention polling
 * Returns a function to stop polling
 */
export function startMentionPolling(
  onMentions: (mentions: Mention[]) => void | Promise<void>,
  intervalMs?: number
): () => void {
  const config = getConfig();
  const pollInterval = intervalMs ?? (config.rate_limits.mentions_poll_interval_minutes ?? 5) * 60 * 1000;
  
  let running = true;
  
  const poll = async () => {
    if (!running) return;
    
    try {
      const result = await pollMentions();
      if (result.newMentions.length > 0) {
        await onMentions(result.newMentions);
      }
    } catch (error) {
      console.error('[mentions] Poll error:', error);
    }
    
    if (running) {
      setTimeout(poll, pollInterval);
    }
  };
  
  // Start polling
  poll();
  
  // Return stop function
  return () => {
    running = false;
  };
}

/**
 * Get classification summary for a batch of mentions
 */
export function summarizeMentions(mentions: Mention[]): Record<MentionClassification, number> {
  const summary: Record<MentionClassification, number> = {
    praise: 0,
    support_question: 0,
    criticism: 0,
    other: 0,
  };
  
  for (const mention of mentions) {
    summary[mention.classification]++;
  }
  
  return summary;
}
