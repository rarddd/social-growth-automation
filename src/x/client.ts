/**
 * X (Twitter) Client Wrapper
 * Wraps bird skill commands for X operations
 * US-006 - Social Growth System
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

// ============================================================================
// Types
// ============================================================================

export interface Tweet {
  id: string;
  text: string;
  author_id: string;
  author_handle: string;
  created_at: string;
  metrics?: TweetMetrics;
}

export interface TweetMetrics {
  likes: number;
  retweets: number;
  replies: number;
  impressions?: number;
}

export interface PostTweetResponse {
  success: boolean;
  tweet_id?: string;
  error?: string;
}

export interface PostThreadResponse {
  success: boolean;
  tweet_ids?: string[];
  error?: string;
}

export interface LikeResponse {
  success: boolean;
  error?: string;
}

export interface MentionsResponse {
  success: boolean;
  mentions: Tweet[];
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

export interface MediaAttachment {
  path?: string;
  url?: string;
  alt_text?: string;
}

// ============================================================================
// Rate Limiting
// ============================================================================

interface RateLimitState {
  requests: number;
  windowStart: number;
  backoffMs: number;
  lastRequest: number;
}

const RATE_LIMITS = {
  postTweet: { limit: 50, windowMs: 24 * 60 * 60 * 1000 },  // 50/day
  postThread: { limit: 50, windowMs: 24 * 60 * 60 * 1000 }, // 50/day (counts per thread)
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

  async checkAndWait(operation: keyof typeof RATE_LIMITS): Promise<void> {
    const config = RATE_LIMITS[operation];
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
// X Client
// ============================================================================

export class XClient {
  private rateLimiter = new RateLimiter();
  private birdSkillPath: string;

  constructor(birdSkillPath = '/root/.openclaw/workspace/skills/bird/scripts') {
    this.birdSkillPath = birdSkillPath;
  }

  /**
   * Execute bird skill command
   */
  private async execBird(command: string, args: string[] = []): Promise<string> {
    const fullCommand = `${this.birdSkillPath}/${command}.sh ${args.map(a => `"${a.replace(/"/g, '\\"')}"`).join(' ')}`;
    try {
      const { stdout, stderr } = await execAsync(fullCommand);
      if (stderr) {
        console.warn(`[bird:${command}] stderr:`, stderr);
      }
      return stdout.trim();
    } catch (error) {
      const err = error as Error & { stderr?: string };
      throw new Error(`bird:${command} failed: ${err.message}${err.stderr ? ` - ${err.stderr}` : ''}`);
    }
  }

  /**
   * Post a single tweet
   */
  async postTweet(content: string, media?: MediaAttachment[]): Promise<PostTweetResponse> {
    await this.rateLimiter.checkAndWait('postTweet');

    try {
      const args = [content];
      if (media?.length) {
        args.push('--media', media.map(m => m.path || m.url).filter(Boolean).join(','));
      }

      const result = await this.execBird('post', args);
      const parsed = this.parseResponse<{ id: string }>(result);

      this.rateLimiter.recordSuccess('postTweet');
      return {
        success: true,
        tweet_id: parsed.id,
      };
    } catch (error) {
      this.rateLimiter.recordFailure('postTweet');
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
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
      const tweetIds: string[] = [];
      let replyTo: string | undefined;

      for (const tweet of tweets) {
        const args = [tweet.content];
        if (replyTo) {
          args.push('--reply-to', replyTo);
        }
        if (tweet.media?.length) {
          args.push('--media', tweet.media.map(m => m.path || m.url).filter(Boolean).join(','));
        }

        const result = await this.execBird('post', args);
        const parsed = this.parseResponse<{ id: string }>(result);
        tweetIds.push(parsed.id);
        replyTo = parsed.id;
      }

      this.rateLimiter.recordSuccess('postThread');
      return {
        success: true,
        tweet_ids: tweetIds,
      };
    } catch (error) {
      this.rateLimiter.recordFailure('postThread');
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Like a tweet
   */
  async likeTweet(id: string): Promise<LikeResponse> {
    await this.rateLimiter.checkAndWait('likeTweet');

    try {
      await this.execBird('like', [id]);
      this.rateLimiter.recordSuccess('likeTweet');
      return { success: true };
    } catch (error) {
      this.rateLimiter.recordFailure('likeTweet');
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get mentions
   */
  async getMentions(): Promise<MentionsResponse> {
    await this.rateLimiter.checkAndWait('getMentions');

    try {
      const result = await this.execBird('mentions', []);
      const parsed = this.parseResponse<{ mentions: Tweet[] }>(result);

      this.rateLimiter.recordSuccess('getMentions');
      return {
        success: true,
        mentions: parsed.mentions || [],
      };
    } catch (error) {
      this.rateLimiter.recordFailure('getMentions');
      return {
        success: false,
        mentions: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get tweets from a user
   */
  async getUserTweets(handle: string): Promise<UserTweetsResponse> {
    await this.rateLimiter.checkAndWait('getUserTweets');

    // Normalize handle (remove @ if present)
    const normalizedHandle = handle.startsWith('@') ? handle.slice(1) : handle;

    try {
      const result = await this.execBird('user-tweets', [normalizedHandle]);
      const parsed = this.parseResponse<{ tweets: Tweet[] }>(result);

      this.rateLimiter.recordSuccess('getUserTweets');
      return {
        success: true,
        tweets: parsed.tweets || [],
      };
    } catch (error) {
      this.rateLimiter.recordFailure('getUserTweets');
      return {
        success: false,
        tweets: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Search tweets
   */
  async searchTweets(query: string): Promise<SearchResponse> {
    await this.rateLimiter.checkAndWait('searchTweets');

    try {
      const result = await this.execBird('search', [query]);
      const parsed = this.parseResponse<{ tweets: Tweet[] }>(result);

      this.rateLimiter.recordSuccess('searchTweets');
      return {
        success: true,
        tweets: parsed.tweets || [],
      };
    } catch (error) {
      this.rateLimiter.recordFailure('searchTweets');
      return {
        success: false,
        tweets: [],
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }

  /**
   * Get rate limit status
   */
  getRateLimitStatus(): Record<string, { used: number; limit: number; resetIn: number }> {
    return this.rateLimiter.getStatus();
  }

  /**
   * Parse JSON response from bird skill
   */
  private parseResponse<T>(output: string): T {
    try {
      return JSON.parse(output) as T;
    } catch {
      // If not JSON, wrap in simple object
      return { raw: output } as T;
    }
  }
}

// Default export singleton
export const xClient = new XClient();
