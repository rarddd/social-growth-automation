/**
 * X (Twitter) Module
 * Re-exports X client and types
 */

export { XClient, xClient } from './client.js';
export type {
  Tweet,
  TweetMetrics,
  MediaAttachment,
  PostTweetResponse,
  PostThreadResponse,
  LikeResponse,
  MentionsResponse,
  UserTweetsResponse,
  SearchResponse,
} from './client.js';
