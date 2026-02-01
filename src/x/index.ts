/**
 * X (Twitter) Module
 * Re-exports X client and types
 */

export { XClient, xClient } from './client.js';

// Function exports
export {
  postTweet,
  likeTweet,
  getMentions,
  getUserTweets,
  searchTweets,
} from './client.js';

// Type exports
export type {
  Tweet,
  TweetMetrics,
  Mention,
  MediaAttachment,
  PostTweetResponse,
  PostThreadResponse,
  LikeResponse,
  MentionsResponse,
  UserTweetsResponse,
  SearchResponse,
} from './client.js';
