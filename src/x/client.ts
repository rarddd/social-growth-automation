/**
 * X/Twitter Client
 * Wrapper around the bird skill for typed Twitter operations
 */

import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

const BIRD_SKILL = '/root/.openclaw/workspace/skills/bird/scripts';

// Types expected by index.ts
export interface TweetMetrics {
  likes: number;
  retweets: number;
  replies: number;
  impressions: number;
}

export interface MediaAttachment {
  id: string;
  type: 'photo' | 'video' | 'gif';
  url: string;
}

export interface Tweet {
  id: string;
  text: string;
  authorId: string;
  authorHandle: string;
  createdAt: string;
  liked?: boolean;
  metrics?: TweetMetrics;
  media?: MediaAttachment[];
}

export interface Mention extends Tweet {
  inReplyToId?: string;
}

export interface PostTweetResponse {
  success: boolean;
  tweet?: Tweet;
  error?: string;
}

export interface PostThreadResponse {
  success: boolean;
  tweets?: Tweet[];
  error?: string;
}

export interface LikeResponse {
  success: boolean;
  tweetId: string;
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

async function runBirdScript(script: string, args: string[] = []): Promise<string> {
  const cmd = `${BIRD_SKILL}/${script} ${args.map(a => `"${a}"`).join(' ')}`;
  try {
    const { stdout } = await execAsync(cmd, { timeout: 30000 });
    return stdout.trim();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Bird script error: ${message}`);
  }
}

/**
 * XClient class for Twitter operations
 */
export class XClient {
  /**
   * Like a tweet by ID
   */
  async likeTweet(tweetId: string): Promise<LikeResponse> {
    try {
      await runBirdScript('like.sh', [tweetId]);
      return { success: true, tweetId };
    } catch (error) {
      return { 
        success: false, 
        tweetId, 
        error: error instanceof Error ? error.message : String(error) 
      };
    }
  }

  /**
   * Get recent mentions for the authenticated account
   */
  async getMentions(sinceId?: string): Promise<MentionsResponse> {
    try {
      const args = sinceId ? ['--since', sinceId] : [];
      const output = await runBirdScript('mentions.sh', args);
      if (!output) return { success: true, mentions: [] };
      const mentions = JSON.parse(output) as Mention[];
      return { success: true, mentions };
    } catch (error) {
      return { 
        success: false, 
        mentions: [],
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Check if a tweet is already liked
   */
  async isTweetLiked(tweetId: string): Promise<boolean> {
    try {
      const output = await runBirdScript('is-liked.sh', [tweetId]);
      return output.toLowerCase() === 'true';
    } catch {
      return false;
    }
  }

  /**
   * Get tweet details by ID
   */
  async getTweet(tweetId: string): Promise<Tweet | null> {
    try {
      const output = await runBirdScript('get-tweet.sh', [tweetId]);
      if (!output) return null;
      return JSON.parse(output) as Tweet;
    } catch {
      return null;
    }
  }

  /**
   * Post a new tweet
   */
  async postTweet(text: string, mediaIds?: string[]): Promise<PostTweetResponse> {
    try {
      const args = [text];
      if (mediaIds?.length) {
        args.push('--media', mediaIds.join(','));
      }
      const output = await runBirdScript('post.sh', args);
      if (!output) return { success: false, error: 'Empty response' };
      const tweet = JSON.parse(output) as Tweet;
      return { success: true, tweet };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Post a thread of tweets
   */
  async postThread(texts: string[]): Promise<PostThreadResponse> {
    try {
      const tweets: Tweet[] = [];
      let replyToId: string | undefined;
      
      for (const text of texts) {
        const args = replyToId ? ['--reply-to', replyToId, text] : [text];
        const output = await runBirdScript('post.sh', args);
        if (output) {
          const tweet = JSON.parse(output) as Tweet;
          tweets.push(tweet);
          replyToId = tweet.id;
        }
      }
      
      return { success: true, tweets };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Reply to a tweet
   */
  async replyToTweet(tweetId: string, text: string): Promise<PostTweetResponse> {
    try {
      const output = await runBirdScript('reply.sh', [tweetId, text]);
      if (!output) return { success: false, error: 'Empty response' };
      const tweet = JSON.parse(output) as Tweet;
      return { success: true, tweet };
    } catch (error) {
      return { 
        success: false, 
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Get tweets from a specific user
   */
  async getUserTweets(handle: string, limit?: number): Promise<UserTweetsResponse> {
    try {
      const args = [handle];
      if (limit) args.push('--limit', String(limit));
      const output = await runBirdScript('user-tweets.sh', args);
      if (!output) return { success: true, tweets: [] };
      const tweets = JSON.parse(output) as Tweet[];
      return { success: true, tweets };
    } catch (error) {
      return { 
        success: false, 
        tweets: [],
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Search for tweets
   */
  async searchTweets(query: string, limit?: number): Promise<SearchResponse> {
    try {
      const args = [query];
      if (limit) args.push('--limit', String(limit));
      const output = await runBirdScript('search.sh', args);
      if (!output) return { success: true, tweets: [] };
      const tweets = JSON.parse(output) as Tweet[];
      return { success: true, tweets };
    } catch (error) {
      return { 
        success: false, 
        tweets: [],
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }
}

// Singleton instance
export const xClient = new XClient();

// Re-export standalone functions for convenience
export async function likeTweet(tweetId: string): Promise<LikeResponse> {
  return xClient.likeTweet(tweetId);
}

export async function getMentions(sinceId?: string): Promise<Mention[]> {
  const response = await xClient.getMentions(sinceId);
  return response.mentions;
}
