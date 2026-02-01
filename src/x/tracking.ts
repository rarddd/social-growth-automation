/**
 * X/Twitter Account Tracking System
 * US-011 - Track competitor, VC, KOL, and whale accounts
 */

import path from 'path';
import { fileURLToPath } from 'url';
import { TrackedAccount } from '../core/types.js';
import { readJSON, updateJSON } from '../core/storage.js';
import { formatAlert, sendNotification } from '../core/notify.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_PATH = path.resolve(__dirname, '../../data/tracked-accounts.json');

export type AccountCategory = 'competitor' | 'vc' | 'kol' | 'whale';

const VALID_CATEGORIES: AccountCategory[] = ['competitor', 'vc', 'kol', 'whale'];

// High engagement threshold for notifications
const HIGH_ENGAGEMENT_THRESHOLD = 100;

export interface Tweet {
  id: string;
  text: string;
  created_at: string;
  author_handle: string;
  metrics: {
    likes: number;
    retweets: number;
    replies: number;
    impressions?: number;
  };
  url: string;
}

export interface FetchTweetsResult {
  handle: string;
  tweets: Tweet[];
  high_engagement: Tweet[];
  fetched_at: string;
}

/**
 * Add an account to track
 */
export async function addAccount(
  handle: string,
  category: AccountCategory,
  notes?: string
): Promise<TrackedAccount> {
  // Normalize handle (remove @ if present)
  const normalizedHandle = handle.replace(/^@/, '').toLowerCase();
  
  // Validate category
  if (!VALID_CATEGORIES.includes(category)) {
    throw new Error(`Invalid category: ${category}. Must be one of: ${VALID_CATEGORIES.join(', ')}`);
  }
  
  const account: TrackedAccount = {
    handle: normalizedHandle,
    platform: 'x',
    category,
    added_at: new Date().toISOString(),
    notes
  };
  
  await updateJSON<TrackedAccount[]>(DATA_PATH, (existing) => {
    const accounts = existing ?? [];
    
    // Check for duplicate
    const existingIndex = accounts.findIndex(
      a => a.handle.toLowerCase() === normalizedHandle && a.platform === 'x'
    );
    
    if (existingIndex >= 0) {
      // Update existing account
      accounts[existingIndex] = {
        ...accounts[existingIndex],
        category,
        notes: notes ?? accounts[existingIndex].notes
      };
      return accounts;
    }
    
    // Add new account
    return [...accounts, account];
  });
  
  return account;
}

/**
 * Remove an account from tracking
 */
export async function removeAccount(handle: string): Promise<boolean> {
  const normalizedHandle = handle.replace(/^@/, '').toLowerCase();
  let removed = false;
  
  await updateJSON<TrackedAccount[]>(DATA_PATH, (existing) => {
    const accounts = existing ?? [];
    const filtered = accounts.filter(a => {
      if (a.handle.toLowerCase() === normalizedHandle && a.platform === 'x') {
        removed = true;
        return false;
      }
      return true;
    });
    return filtered;
  });
  
  return removed;
}

/**
 * Get all tracked accounts, optionally filtered by category
 */
export async function getTrackedAccounts(
  category?: AccountCategory
): Promise<TrackedAccount[]> {
  const accounts = await readJSON<TrackedAccount[]>(DATA_PATH) ?? [];
  
  // Filter to X platform only
  let filtered = accounts.filter(a => a.platform === 'x');
  
  // Filter by category if provided
  if (category) {
    if (!VALID_CATEGORIES.includes(category)) {
      throw new Error(`Invalid category: ${category}. Must be one of: ${VALID_CATEGORIES.join(', ')}`);
    }
    filtered = filtered.filter(a => a.category === category);
  }
  
  return filtered;
}

/**
 * Fetch latest tweets for a tracked account
 * Note: This is a stub - actual implementation requires X API integration
 */
export async function fetchLatestTweets(
  handle: string,
  options: { limit?: number; notify_high_engagement?: boolean } = {}
): Promise<FetchTweetsResult> {
  const { limit = 10, notify_high_engagement = true } = options;
  const normalizedHandle = handle.replace(/^@/, '').toLowerCase();
  
  // Verify account is tracked
  const accounts = await getTrackedAccounts();
  const tracked = accounts.find(a => a.handle.toLowerCase() === normalizedHandle);
  
  if (!tracked) {
    throw new Error(`Account @${normalizedHandle} is not being tracked. Add it first with addAccount().`);
  }
  
  // TODO: Replace with actual X API call
  // This would use the X API v2 to fetch recent tweets
  // Example endpoint: GET /2/users/:id/tweets
  const tweets: Tweet[] = await fetchFromXAPI(normalizedHandle, limit);
  
  // Identify high-engagement tweets
  const high_engagement = tweets.filter(t => t.metrics.likes >= HIGH_ENGAGEMENT_THRESHOLD);
  
  // Send notifications for high-engagement posts
  if (notify_high_engagement && high_engagement.length > 0) {
    for (const tweet of high_engagement) {
      await notifyHighEngagement(tweet, tracked.category);
    }
  }
  
  return {
    handle: normalizedHandle,
    tweets,
    high_engagement,
    fetched_at: new Date().toISOString()
  };
}

/**
 * Fetch tweets from X API (stub for actual implementation)
 */
async function fetchFromXAPI(handle: string, limit: number): Promise<Tweet[]> {
  // TODO: Implement actual X API integration
  // This would:
  // 1. Use process.env.X_BEARER_TOKEN for authentication
  // 2. Look up user ID from handle
  // 3. Fetch recent tweets with metrics
  // 
  // For now, return empty array - actual integration pending
  console.log(`[X API] Would fetch ${limit} tweets from @${handle}`);
  return [];
}

/**
 * Send notification for high-engagement posts
 */
async function notifyHighEngagement(tweet: Tweet, category: AccountCategory): Promise<void> {
  const categoryEmoji: Record<AccountCategory, string> = {
    competitor: '🏢',
    vc: '💰',
    kol: '🎯',
    whale: '🐋'
  };
  
  const message = `${categoryEmoji[category]} High-engagement post from @${tweet.author_handle} (${category})

❤️ ${tweet.metrics.likes} | 🔁 ${tweet.metrics.retweets} | 💬 ${tweet.metrics.replies}

"${tweet.text.slice(0, 200)}${tweet.text.length > 200 ? '...' : ''}"

${tweet.url}`;

  await sendNotification(formatAlert(message, 'info'));
}

/**
 * Fetch tweets for all tracked accounts in a category
 */
export async function fetchAllInCategory(
  category: AccountCategory,
  options: { limit?: number; notify_high_engagement?: boolean } = {}
): Promise<FetchTweetsResult[]> {
  const accounts = await getTrackedAccounts(category);
  const results: FetchTweetsResult[] = [];
  
  for (const account of accounts) {
    try {
      const result = await fetchLatestTweets(account.handle, options);
      results.push(result);
    } catch (error) {
      console.error(`[Tracking] Error fetching tweets for @${account.handle}:`, error);
    }
  }
  
  return results;
}

/**
 * Get summary of all tracked accounts
 */
export async function getTrackingSummary(): Promise<{
  total: number;
  by_category: Record<AccountCategory, number>;
  accounts: TrackedAccount[];
}> {
  const accounts = await getTrackedAccounts();
  
  const by_category: Record<AccountCategory, number> = {
    competitor: 0,
    vc: 0,
    kol: 0,
    whale: 0
  };
  
  for (const account of accounts) {
    by_category[account.category]++;
  }
  
  return {
    total: accounts.length,
    by_category,
    accounts
  };
}
