// Core types for Social Growth system

export interface PostingTimes {
  timezone: string;
  slots: string[];
}

export interface RateLimits {
  tweets_per_day: number;
  likes_per_hour: number;
  mentions_poll_interval_minutes: number;
}

export interface NotificationPrefs {
  daily_digest_time: string;
  high_engagement_threshold: number;
  notify_on_mentions: boolean;
}

export interface PlatformConfig {
  enabled: boolean;
  auto_like_mentions?: boolean;
}

export interface Config {
  posting_times: PostingTimes;
  rate_limits: RateLimits;
  notification_prefs: NotificationPrefs;
  platforms: {
    x: PlatformConfig;
    discord: PlatformConfig;
  };
  dashboard: {
    port: number;
  };
}

export interface PostMetrics {
  likes: number;
  retweets: number;
  replies: number;
  impressions: number;
}

export interface Post {
  id: string;
  content: string;
  media: string[];
  platform: 'x' | 'discord';
  status: 'draft' | 'scheduled' | 'posted' | 'failed';
  scheduled_time?: string;
  posted_time?: string;
  metrics?: PostMetrics;
}

export interface TrackedAccount {
  handle: string;
  platform: 'x' | 'discord';
  category: 'competitor' | 'vc' | 'kol' | 'whale';
  added_at: string;
  notes?: string;
}

export interface DailyAnalytics {
  date: string;
  followers: number;
  impressions: number;
  engagement_rate: number;
  top_posts: string[];
}

export type DraftStatus = 'draft' | 'pending_review' | 'approved' | 'scheduled' | 'posted' | 'rejected';

export interface Draft {
  id: string;
  content: string;
  media: string[];
  platform: 'x' | 'discord';
  status: DraftStatus;
  scheduled_time?: string;
  created_at: string;
  updated_at: string;
}

export interface DraftFilter {
  status?: DraftStatus;
  platform?: 'x' | 'discord';
}
