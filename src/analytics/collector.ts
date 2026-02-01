/**
 * Analytics Data Collector
 * US-012: Collects daily metrics from X platform
 */

import { promises as fs } from 'fs';
import * as path from 'path';
import { format, subDays } from 'date-fns';
import { PostMetrics, DailyAnalytics } from '../core/types.js';

// Data paths
const ANALYTICS_DIR = 'data/analytics/daily';
const POSTS_DIR = 'data/analytics/posts';
const ACCOUNTS_DIR = 'data/analytics/accounts';

/**
 * Metrics for a single post with engagement calculation
 */
export interface PostEngagementMetrics extends PostMetrics {
  postId: string;
  content: string;
  postedAt: string;
  engagementRate: number;
}

/**
 * Daily metrics collection result
 */
export interface DailyMetricsCollection {
  date: string;
  collectedAt: string;
  followerCount: number;
  followerDelta: number;
  totalImpressions: number;
  totalLikes: number;
  totalReplies: number;
  totalRetweets: number;
  overallEngagementRate: number;
  topPosts: PostEngagementMetrics[];
  postsAnalyzed: number;
}

/**
 * Calculate engagement rate from metrics
 * Formula: (likes + replies + retweets) / impressions * 100
 */
export function calculateEngagementRate(metrics: PostMetrics): number {
  if (metrics.impressions === 0) {
    return 0;
  }
  const engagements = metrics.likes + metrics.replies + metrics.retweets;
  return (engagements / metrics.impressions) * 100;
}

/**
 * Fetch metrics for all posts from the last N days
 * Uses the bird skill via OpenClaw CLI
 */
async function fetchPostMetrics(daysBack: number = 7): Promise<PostEngagementMetrics[]> {
  const { execSync } = await import('child_process');
  
  try {
    // Get recent posts using bird skill
    const result = execSync(
      `openclaw exec bird -- timeline --user me --count 100`,
      { encoding: 'utf-8', timeout: 30000 }
    );
    
    const posts = JSON.parse(result);
    const cutoffDate = subDays(new Date(), daysBack);
    
    return posts
      .filter((post: any) => new Date(post.created_at) >= cutoffDate)
      .map((post: any) => {
        const metrics: PostMetrics = {
          likes: post.public_metrics?.like_count ?? 0,
          retweets: post.public_metrics?.retweet_count ?? 0,
          replies: post.public_metrics?.reply_count ?? 0,
          impressions: post.public_metrics?.impression_count ?? 0,
        };
        
        return {
          postId: post.id,
          content: post.text,
          postedAt: post.created_at,
          ...metrics,
          engagementRate: calculateEngagementRate(metrics),
        };
      });
  } catch (error) {
    console.error('[Analytics] Failed to fetch post metrics:', error);
    return [];
  }
}

/**
 * Fetch current follower count
 */
async function fetchFollowerCount(): Promise<number> {
  const { execSync } = await import('child_process');
  
  try {
    const result = execSync(
      `openclaw exec bird -- user me --fields public_metrics`,
      { encoding: 'utf-8', timeout: 15000 }
    );
    
    const user = JSON.parse(result);
    return user.public_metrics?.followers_count ?? 0;
  } catch (error) {
    console.error('[Analytics] Failed to fetch follower count:', error);
    return 0;
  }
}

/**
 * Get previous day's metrics to calculate delta
 */
async function getPreviousDayMetrics(currentDate: Date): Promise<DailyMetricsCollection | null> {
  const previousDate = format(subDays(currentDate, 1), 'yyyy-MM-dd');
  const filePath = path.join(ANALYTICS_DIR, `${previousDate}.json`);
  
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data) as DailyMetricsCollection;
  } catch {
    return null;
  }
}

/**
 * Identify top 5 posts by engagement rate
 */
function identifyTopPosts(posts: PostEngagementMetrics[], limit: number = 5): PostEngagementMetrics[] {
  return [...posts]
    .sort((a, b) => b.engagementRate - a.engagementRate)
    .slice(0, limit);
}

/**
 * Collect all daily metrics from X platform
 * Main entry point for the analytics collector
 */
export async function collectDailyMetrics(date: Date = new Date()): Promise<DailyMetricsCollection> {
  const dateStr = format(date, 'yyyy-MM-dd');
  console.log(`[Analytics] Collecting metrics for ${dateStr}`);
  
  // Fetch all data in parallel
  const [postMetrics, followerCount, previousMetrics] = await Promise.all([
    fetchPostMetrics(7),
    fetchFollowerCount(),
    getPreviousDayMetrics(date),
  ]);
  
  // Calculate follower delta
  const followerDelta = previousMetrics 
    ? followerCount - previousMetrics.followerCount 
    : 0;
  
  // Aggregate metrics
  const totals = postMetrics.reduce(
    (acc, post) => ({
      impressions: acc.impressions + post.impressions,
      likes: acc.likes + post.likes,
      replies: acc.replies + post.replies,
      retweets: acc.retweets + post.retweets,
    }),
    { impressions: 0, likes: 0, replies: 0, retweets: 0 }
  );
  
  // Calculate overall engagement rate
  const overallEngagementRate = totals.impressions > 0
    ? ((totals.likes + totals.replies + totals.retweets) / totals.impressions) * 100
    : 0;
  
  // Identify top posts
  const topPosts = identifyTopPosts(postMetrics, 5);
  
  const collection: DailyMetricsCollection = {
    date: dateStr,
    collectedAt: new Date().toISOString(),
    followerCount,
    followerDelta,
    totalImpressions: totals.impressions,
    totalLikes: totals.likes,
    totalReplies: totals.replies,
    totalRetweets: totals.retweets,
    overallEngagementRate: Math.round(overallEngagementRate * 1000) / 1000,
    topPosts,
    postsAnalyzed: postMetrics.length,
  };
  
  // Store the collection
  await storeDailyMetrics(collection);
  
  console.log(`[Analytics] Collected metrics: ${postMetrics.length} posts, ${followerCount} followers (${followerDelta >= 0 ? '+' : ''}${followerDelta})`);
  
  return collection;
}

/**
 * Store daily metrics to JSON file
 */
async function storeDailyMetrics(metrics: DailyMetricsCollection): Promise<void> {
  const filePath = path.join(ANALYTICS_DIR, `${metrics.date}.json`);
  
  // Ensure directory exists
  await fs.mkdir(ANALYTICS_DIR, { recursive: true });
  
  await fs.writeFile(
    filePath,
    JSON.stringify(metrics, null, 2),
    'utf-8'
  );
  
  console.log(`[Analytics] Stored metrics to ${filePath}`);
}

/**
 * Get metrics for a specific date
 */
export async function getMetricsForDate(date: string): Promise<DailyMetricsCollection | null> {
  const filePath = path.join(ANALYTICS_DIR, `${date}.json`);
  
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    return JSON.parse(data) as DailyMetricsCollection;
  } catch {
    return null;
  }
}

/**
 * Get metrics for a date range
 */
export async function getMetricsRange(
  startDate: Date,
  endDate: Date
): Promise<DailyMetricsCollection[]> {
  const results: DailyMetricsCollection[] = [];
  const current = new Date(startDate);
  
  while (current <= endDate) {
    const dateStr = format(current, 'yyyy-MM-dd');
    const metrics = await getMetricsForDate(dateStr);
    if (metrics) {
      results.push(metrics);
    }
    current.setDate(current.getDate() + 1);
  }
  
  return results;
}

/**
 * Calculate weekly summary from daily metrics
 */
export async function getWeeklySummary(endDate: Date = new Date()): Promise<{
  period: { start: string; end: string };
  avgEngagementRate: number;
  totalImpressions: number;
  followerGrowth: number;
  bestPost: PostEngagementMetrics | null;
}> {
  const startDate = subDays(endDate, 6);
  const metrics = await getMetricsRange(startDate, endDate);
  
  if (metrics.length === 0) {
    return {
      period: { start: format(startDate, 'yyyy-MM-dd'), end: format(endDate, 'yyyy-MM-dd') },
      avgEngagementRate: 0,
      totalImpressions: 0,
      followerGrowth: 0,
      bestPost: null,
    };
  }
  
  const avgEngagementRate = metrics.reduce((sum, m) => sum + m.overallEngagementRate, 0) / metrics.length;
  const totalImpressions = metrics.reduce((sum, m) => sum + m.totalImpressions, 0);
  const followerGrowth = metrics.reduce((sum, m) => sum + m.followerDelta, 0);
  
  // Find best post across the week
  const allTopPosts = metrics.flatMap(m => m.topPosts);
  const bestPost = allTopPosts.length > 0
    ? allTopPosts.reduce((best, post) => post.engagementRate > best.engagementRate ? post : best)
    : null;
  
  return {
    period: { start: format(startDate, 'yyyy-MM-dd'), end: format(endDate, 'yyyy-MM-dd') },
    avgEngagementRate: Math.round(avgEngagementRate * 1000) / 1000,
    totalImpressions,
    followerGrowth,
    bestPost,
  };
}

// CLI entry point
if (process.argv[1]?.endsWith('collector.js') || process.argv[1]?.endsWith('collector.ts')) {
  collectDailyMetrics()
    .then(metrics => {
      console.log('\n📊 Daily Metrics Summary:');
      console.log(`   Followers: ${metrics.followerCount} (${metrics.followerDelta >= 0 ? '+' : ''}${metrics.followerDelta})`);
      console.log(`   Impressions: ${metrics.totalImpressions.toLocaleString()}`);
      console.log(`   Engagement Rate: ${metrics.overallEngagementRate.toFixed(3)}%`);
      console.log(`   Posts Analyzed: ${metrics.postsAnalyzed}`);
      console.log('\n🏆 Top 5 Posts by Engagement:');
      metrics.topPosts.forEach((post, i) => {
        console.log(`   ${i + 1}. [${post.engagementRate.toFixed(2)}%] ${post.content.slice(0, 50)}...`);
      });
    })
    .catch(console.error);
}
