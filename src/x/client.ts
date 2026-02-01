/**
 * X (Twitter) Client Wrapper
 * Wraps bird skill commands for X operations
 * US-006 - Social Growth System
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const BIRD_SKILL = '/root/.openclaw/workspace/skills/bird/scripts';

// ============================================================================
// Types
// ============================================================================

export interface Tweet {
  id: string;
  text: string;
  authorId: string;
  authorHandle: string;
  createdAt: string;
  liked?: boolean;
  metrics?: TweetMetrics;
}

export interface TweetMetrics {
  likes: number;
  retweets: number;
  replies: number;
  impressions?: number;
}

export interface Mention extends Tweet {
  inReplyToId?: string;
}

export interface MediaAttachment {
  path?: string;
  url?: string;
  altText?: string;
}

export interface PostTweetResponse {
  success: boolean;
  tweet?: Tweet;
  tweetId?: string;
  error?: string;
}

export interface PostThreadResponse {
  success: boolean;
  tweets?: Tweet[];
  tweetIds?: string[];
  error?: string;
}

export interface LikeResponse {
  success: boolean;
  tweetId?: string;
  error?: string;
}

export interface MentionsResponse {
  success: boolean;
  mentions: Mention[];
  error?: string;
}

export interface UserTweetsResponse {
  success: boolean;
  tweets: Tweet[];
  error?: string;
}

export interface SearchResponse {
  success: boolean;
  tweets: Tweet[];
  error?: string;
}

// ============================================================================
// Rate Limiting with Exponential Backoff
// ============================================================================

interface RateLimitState {
  requests: number;
  windowStart: number;
  backoffMs: number;
  lastRequest: number;
}

const RATE_LIMITS: Record<string, { limit: number; windowMs: number }> = {
  postTweet: { limit: 50, windowMs: 24 * 60 * 60 * 1000 },  // 50/day
  postThread: { limit: 50, windowMs: 24 * 60 * 60 * 1000 }, // 50/day
  likeTweet: { limit: 100, windowMs: 60 * 60 * 1000 },      // 100/hour
  getMentions: { limit: 180, windowMs: 15 * 60 * 1000 },    // 180/15min
  getUserTweets: { limit: 180, windowMs: 15 * 60 * 1000 },  // 180/15min
  searchTweets: { limit: 180, windowMs: 15 * 60 * 1000 },   // 180/15min
};

const BASE_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 60000;

class RateLimiter {
  private state: Map<string, RateLimitState> = new Map();

  private getState(operation: string): RateLimitState {
    if (!this.state.has(operation)) {
      this.state.set(operation, {
        requests: 0,
        windowStart: Date.now(),
        backoffMs: BASE_BACKOFF_MS,
        lastRequest: 0,
      });
    }
    return this.state.get(operation)!;
  }

  async checkAndWait(operation: string): Promise<void> {
    const config = RATE_LIMITS[operation];
    if (!config) return; // No rate limit for this operation

    const state = this.getState(operation);
    const now = Date.now();

    // Reset window if expired
    if (now - state.windowStart > config.windowMs) {
      state.requests = 0;
      state.windowStart = now;
      state.backoffMs = BASE_BACKOFF_MS;
    }

    // Check if at limit
    if (state.requests >= config.limit) {
      const waitTime = Math.min(state.backoffMs, MAX_BACKOFF_MS);
      console.log(`[RateLimit] ${operation}: at limit, backing off ${waitTime}ms`);
      await this.sleep(waitTime);
      state.backoffMs = Math.min(state.backoffMs * 2, MAX_BACKOFF_MS);
      return this.checkAndWait(operation);
    }

    state.requests++;
    state.lastRequest = now;
  }

  recordSuccess(operation: string): void {
    const state = this.getState(operation);
    state.backoffMs = BASE_BACKOFF_MS;
  }

  recordFailure(operation: string): void {
    const state = this.getState(operation);
    state.backoffMs = Math.min(state.backoffMs * 2, MAX_BACKOFF_MS);
  }

  getStatus(): Record<string, { used: number; limit: number; resetIn: number }> {
    const status: Record<string, { used: number; limit: number; resetIn: number }> = {};
    const now = Date.now();

    for (const [op, config] of Object.entries(RATE_LIMITS)) {
      const state = this.state.get(op);
      if (state) {
        const resetIn = Math.max(0, config.windowMs - (now - state.windowStart));
        status[op] = { used: state.requests, limit: config.limit, resetIn };
      } else {
        status[op] = { used: 0, limit: config.limit, resetIn: config.windowMs };
      }
    }

    return status;
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// ============================================================================
// Bird Script Executor
// ============================================================================

async function runBirdScript(script: string, args: string[] = []): Promise<string> {
  const escapedArgs = args.map(a => `"${a.replace(/"/g, '\\"')}"`).join(' ');
  const cmd = `${BIRD_SKILL}/${script} ${escapedArgs}`;
  try {
    const { stdout } = await execAsync(cmd, { timeout: 30000 });
    return stdout.trim();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Bird script error: ${message}`);
  }
}

function parseJsonOutput<T>(output: string): T | null {
  if (!output) return null;
  try {
    return JSON.parse(output) as T;
  } catch {
    return null;
  }
}

// ============================================================================
// X Client Class
// ============================================================================

export class XClient {
  private rateLimiter = new RateLimiter();

  /**
   * Post a single tweet
   */
  async postTweet(content: string, media?: MediaAttachment[]): Promise<PostTweetResponse> {
    await this.rateLimiter.checkAndWait('postTweet');

    try {
      const args = [content];
      if (media?.length) {
        const mediaPaths = media.map(m => m.path || m.url).filter(Boolean);
        if (mediaPaths.length) {
          args.push('--media', mediaPaths.join(','));
        }
      }

      const output = await runBirdScript('post.sh', args);
      const tweet = parseJsonOutput<Tweet>(output);

      this.rateLimiter.recordSuccess('postTweet');
      return {
        success: true,
        tweet: tweet ?? undefined,
        tweetId: tweet?.id,
      };
    } catch (error) {
      this.rateLimiter.recordFailure('postTweet');
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Post a thread (multiple tweets in sequence)
   */
  async postThread(tweets: Array<{ content: string; media?: MediaAttachment[] }>): Promise<PostThreadResponse> {
    await this.rateLimiter.checkAndWait('postThread');

    if (!tweets.length) {
      return { success: false, error: 'Thread cannot be empty' };
    }

    try {
      const postedTweets: Tweet[] = [];
      const tweetIds: string[] = [];
      let replyToId: string | undefined;

      for (const tweet of tweets) {
        const args = [tweet.content];
        if (replyToId) {
          args.push('--reply-to', replyToId);
        }
        if (tweet.media?.length) {
          const mediaPaths = tweet.media.map(m => m.path || m.url).filter(Boolean);
          if (mediaPaths.length) {
            args.push('--media', mediaPaths.join(','));
          }
        }

        const output = await runBirdScript('post.sh', args);
        const posted = parseJsonOutput<Tweet>(output);
        
        if (posted) {
          postedTweets.push(posted);
          tweetIds.push(posted.id);
          replyToId = posted.id;
        }
      }

      this.rateLimiter.recordSuccess('postThread');
      return {
        success: true,
        tweets: postedTweets,
        tweetIds,
      };
    } catch (error) {
      this.rateLimiter.recordFailure('postThread');
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Like a tweet by ID
   */
  async likeTweet(id: string): Promise<LikeResponse> {
    await this.rateLimiter.checkAndWait('likeTweet');

    try {
      await runBirdScript('like.sh', [id]);
      this.rateLimiter.recordSuccess('likeTweet');
      return { success: true, tweetId: id };
    } catch (error) {
      this.rateLimiter.recordFailure('likeTweet');
      return {
        success: false,
        tweetId: id,
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get mentions for the authenticated account
   */
  async getMentions(sinceId?: string): Promise<MentionsResponse> {
    await this.rateLimiter.checkAndWait('getMentions');

    try {
      const args = sinceId ? ['--since', sinceId] : [];
      const output = await runBirdScript('mentions.sh', args);
      const mentions = parseJsonOutput<Mention[]>(output) ?? [];

      this.rateLimiter.recordSuccess('getMentions');
      return { success: true, mentions };
    } catch (error) {
      this.rateLimiter.recordFailure('getMentions');
      return {
        success: false,
        mentions: [],
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get tweets from a specific user
   */
  async getUserTweets(handle: string, limit = 20): Promise<UserTweetsResponse> {
    await this.rateLimiter.checkAndWait('getUserTweets');

    // Normalize handle (remove @ if present)
    const normalizedHandle = handle.startsWith('@') ? handle.slice(1) : handle;

    try {
      const output = await runBirdScript('user-tweets.sh', [normalizedHandle, String(limit)]);
      const tweets = parseJsonOutput<Tweet[]>(output) ?? [];

      this.rateLimiter.recordSuccess('getUserTweets');
      return { success: true, tweets };
    } catch (error) {
      this.rateLimiter.recordFailure('getUserTweets');
      return {
        success: false,
        tweets: [],
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Search tweets by query
   */
  async searchTweets(query: string, limit = 20): Promise<SearchResponse> {
    await this.rateLimiter.checkAndWait('searchTweets');

    try {
      const output = await runBirdScript('search.sh', [query, String(limit)]);
      const tweets = parseJsonOutput<Tweet[]>(output) ?? [];

      this.rateLimiter.recordSuccess('searchTweets');
      return { success: true, tweets };
    } catch (error) {
      this.rateLimiter.recordFailure('searchTweets');
      return {
        success: false,
        tweets: [],
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * Get current rate limit status
   */
  getRateLimitStatus(): Record<string, { used: number; limit: number; resetIn: number }> {
    return this.rateLimiter.getStatus();
  }
}

// ============================================================================
// Singleton & Legacy Exports
// ============================================================================

export const xClient = new XClient();

// Legacy function exports for backward compatibility
export async function postTweet(content: string, media?: MediaAttachment[]): Promise<PostTweetResponse> {
  return xClient.postTweet(content, media);
}

export async function likeTweet(id: string): Promise<LikeResponse> {
  return xClient.likeTweet(id);
}

export async function getMentions(sinceId?: string): Promise<MentionsResponse> {
  return xClient.getMentions(sinceId);
}

export async function getUserTweets(handle: string, limit?: number): Promise<UserTweetsResponse> {
  return xClient.getUserTweets(handle, limit);
}

export async function searchTweets(query: string, limit?: number): Promise<SearchResponse> {
  return xClient.searchTweets(query, limit);
}
