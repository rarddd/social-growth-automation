/**
 * Social Growth Automation - Data Types
 * Core schemas for all data structures
 */

// ============================================
// Post Types
// ============================================

export type PostStatus = 
  | 'draft'
  | 'pending_review'
  | 'approved'
  | 'scheduled'
  | 'posted'
  | 'rejected';

export type Platform = 'x' | 'discord';

export interface PostMetrics {
  impressions: number;
  likes: number;
  retweets: number;
  quotes: number;
  replies: number;
  linkClicks: number;
  profileVisits: number;
  engagementRate: number;
  /** Timestamps when metrics were captured */
  capturedAt: {
    '30min'?: string;
    '1h'?: string;
    '4h'?: string;
    '24h'?: string;
    '7d'?: string;
  };
}

export interface MediaAttachment {
  type: 'image' | 'video' | 'gif';
  url: string;
  altText?: string;
}

export interface Post {
  id: string;
  content: string;
  media: MediaAttachment[];
  platform: Platform;
  status: PostStatus;
  /** ISO timestamp for scheduled posting */
  scheduledTime?: string;
  /** ISO timestamp when actually posted */
  postedTime?: string;
  /** Platform-specific post ID after publishing */
  platformId?: string;
  /** Thread parent ID if part of a thread */
  threadParentId?: string;
  /** Thread position (0 = first tweet) */
  threadPosition?: number;
  metrics?: PostMetrics;
  /** Who approved this post */
  approvedBy?: string;
  /** Approval timestamp */
  approvedAt?: string;
  /** Rejection reason if rejected */
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

// ============================================
// Tracked Account Types
// ============================================

export type AccountCategory = 
  | 'competitor'
  | 'vc'
  | 'kol'
  | 'whale'
  | 'partner'
  | 'follower'
  | 'other';

export interface TrackedAccount {
  handle: string;
  platform: Platform;
  category: AccountCategory;
  /** Platform-specific user ID */
  platformUserId?: string;
  displayName?: string;
  bio?: string;
  followerCount?: number;
  addedAt: string;
  lastChecked?: string;
  notes?: string;
  /** Whether to receive notifications about this account */
  notifyOnActivity: boolean;
  /** Priority for engagement (higher = more important) */
  engagementPriority: number;
}

export interface TrackedAccountsFile {
  accounts: TrackedAccount[];
  lastUpdated: string | null;
}

// ============================================
// Daily Analytics Types
// ============================================

export interface DailyAnalytics {
  date: string; // YYYY-MM-DD
  platform: Platform;
  followers: {
    count: number;
    delta: number; // change from previous day
  };
  impressions: {
    total: number;
    organic: number;
    promoted: number;
  };
  engagementRate: number;
  postsPublished: number;
  topPosts: Array<{
    postId: string;
    impressions: number;
    engagementRate: number;
  }>;
  mentionsReceived: number;
  mentionsLiked: number;
  mentionsReplied: number;
}

// ============================================
// Account Analytics Types
// ============================================

export interface AccountAnalytics {
  handle: string;
  platform: Platform;
  snapshots: Array<{
    date: string;
    followerCount: number;
    followingCount: number;
    postCount: number;
    avgEngagementRate?: number;
  }>;
  lastUpdated: string;
}

// ============================================
// Mention Types
// ============================================

export type MentionClassification = 
  | 'praise'
  | 'support_question'
  | 'criticism'
  | 'spam'
  | 'other';

export interface Mention {
  id: string;
  platform: Platform;
  platformMentionId: string;
  authorHandle: string;
  authorDisplayName?: string;
  content: string;
  classification: MentionClassification;
  /** Whether we auto-liked this mention */
  autoLiked: boolean;
  autoLikedAt?: string;
  /** Suggested reply if generated */
  suggestedReply?: string;
  /** Whether Ali approved the reply */
  replyApproved?: boolean;
  repliedAt?: string;
  detectedAt: string;
}

// ============================================
// Notification Types
// ============================================

export type NotificationType = 
  | 'approval_request'
  | 'post_success'
  | 'post_failure'
  | 'high_engagement'
  | 'low_engagement'
  | 'mention_alert'
  | 'account_activity'
  | 'daily_digest'
  | 'error';

export interface Notification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  /** Optional data payload */
  data?: Record<string, unknown>;
  /** Telegram inline keyboard buttons */
  buttons?: Array<{
    text: string;
    callbackData: string;
  }>;
  sentAt?: string;
  /** Whether user acknowledged/responded */
  acknowledged: boolean;
  acknowledgedAt?: string;
}

// ============================================
// Configuration Types
// ============================================

export interface PostingSchedule {
  /** Days of week (0=Sunday, 6=Saturday) */
  days: number[];
  /** Times in 24h format ["09:00", "14:00", "19:00"] */
  times: string[];
}

export interface RateLimits {
  /** Max posts per day */
  postsPerDay: number;
  /** Max likes per hour */
  likesPerHour: number;
  /** Min seconds between API calls */
  apiCooldownSeconds: number;
}

export interface NotificationPreferences {
  /** Telegram chat ID for notifications */
  telegramChatId: string;
  /** Whether to send daily digest */
  dailyDigest: boolean;
  /** Time for daily digest (24h format) */
  dailyDigestTime: string;
  /** Notify on high engagement posts */
  highEngagementAlert: boolean;
  /** Engagement rate threshold for alerts (e.g., 0.05 = 5%) */
  highEngagementThreshold: number;
}

export interface Config {
  postingSchedule: PostingSchedule;
  rateLimits: RateLimits;
  notifications: NotificationPreferences;
  /** Warmup engagement before posting */
  warmup: {
    enabled: boolean;
    minutesBefore: number;
    minLikes: number;
    maxLikes: number;
  };
  /** Mention monitoring settings */
  mentionMonitoring: {
    enabled: boolean;
    pollIntervalMinutes: number;
    autoLike: boolean;
  };
}

// ============================================
// Storage Metadata Types
// ============================================

export interface StorageMetadata {
  version: string;
  createdAt: string;
  lastBackup?: string;
}
