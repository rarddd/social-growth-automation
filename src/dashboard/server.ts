/**
 * Dashboard Backend Server
 * Express + WebSocket for real-time social growth monitoring
 */

import express, { Request, Response, NextFunction } from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { promises as fs } from 'fs';
import path from 'path';
import { readJSON } from '../core/storage.js';
import type { DailyAnalytics, Post, TrackedAccount } from '../core/types.js';

const PORT = process.env.DASHBOARD_PORT ? parseInt(process.env.DASHBOARD_PORT, 10) : 3940;

// Data directories
const DATA_DIR = 'data';
const ANALYTICS_DIR = path.join(DATA_DIR, 'analytics');
const POSTS_DIR = path.join(DATA_DIR, 'content/posts');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts/tracked.json');

// Initialize Express app
const app = express();
app.use(express.json());

// CORS middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
    return;
  }
  next();
});

// Health check
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

/**
 * GET /api/metrics
 * Returns daily analytics metrics for the past N days
 */
app.get('/api/metrics', async (req: Request, res: Response) => {
  try {
    const days = parseInt(req.query.days as string) || 30;
    const metrics: DailyAnalytics[] = [];
    
    // Ensure analytics directory exists
    await fs.mkdir(ANALYTICS_DIR, { recursive: true });
    
    try {
      const files = await fs.readdir(ANALYTICS_DIR);
      const jsonFiles = files.filter(f => f.endsWith('.json') && !f.endsWith('.backup'));
      
      for (const file of jsonFiles) {
        const data = await readJSON<DailyAnalytics>(path.join(ANALYTICS_DIR, file));
        if (data) {
          metrics.push(data);
        }
      }
    } catch (e) {
      // Directory doesn't exist or is empty - return empty array
    }
    
    // Sort by date descending and limit
    const sorted = metrics
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, days);
    
    // Calculate aggregate stats
    const totalImpressions = sorted.reduce((sum, m) => sum + m.impressions, 0);
    const avgEngagement = sorted.length > 0
      ? sorted.reduce((sum, m) => sum + m.engagement_rate, 0) / sorted.length
      : 0;
    const latestFollowers = sorted[0]?.followers ?? 0;
    const followerGrowth = sorted.length > 1
      ? sorted[0].followers - sorted[sorted.length - 1].followers
      : 0;
    
    res.json({
      metrics: sorted,
      summary: {
        totalImpressions,
        avgEngagementRate: avgEngagement,
        currentFollowers: latestFollowers,
        followerGrowth,
        period: `${days} days`
      }
    });
  } catch (error) {
    console.error('[Dashboard] Error fetching metrics:', error);
    res.status(500).json({ error: 'Failed to fetch metrics' });
  }
});

/**
 * GET /api/posts
 * Returns posts with performance metrics
 */
app.get('/api/posts', async (req: Request, res: Response) => {
  try {
    const limit = parseInt(req.query.limit as string) || 50;
    const status = req.query.status as string | undefined;
    const platform = req.query.platform as string | undefined;
    const posts: Post[] = [];
    
    // Ensure posts directory exists
    await fs.mkdir(POSTS_DIR, { recursive: true });
    
    try {
      const files = await fs.readdir(POSTS_DIR);
      const jsonFiles = files.filter(f => f.endsWith('.json') && !f.endsWith('.backup'));
      
      for (const file of jsonFiles) {
        const post = await readJSON<Post>(path.join(POSTS_DIR, file));
        if (!post) continue;
        
        // Apply filters
        if (status && post.status !== status) continue;
        if (platform && post.platform !== platform) continue;
        
        posts.push(post);
      }
    } catch (e) {
      // Directory doesn't exist - return empty array
    }
    
    // Sort by posted_time (most recent first), then scheduled_time
    const sorted = posts
      .sort((a, b) => {
        const dateA = a.posted_time || a.scheduled_time || '1970-01-01';
        const dateB = b.posted_time || b.scheduled_time || '1970-01-01';
        return new Date(dateB).getTime() - new Date(dateA).getTime();
      })
      .slice(0, limit);
    
    // Calculate performance stats
    const postedPosts = sorted.filter(p => p.status === 'posted' && p.metrics);
    const totalEngagements = postedPosts.reduce((sum, p) => {
      if (!p.metrics) return sum;
      return sum + p.metrics.likes + p.metrics.retweets + p.metrics.replies;
    }, 0);
    
    res.json({
      posts: sorted,
      summary: {
        total: posts.length,
        posted: postedPosts.length,
        totalEngagements,
        avgEngagementsPerPost: postedPosts.length > 0
          ? totalEngagements / postedPosts.length
          : 0
      }
    });
  } catch (error) {
    console.error('[Dashboard] Error fetching posts:', error);
    res.status(500).json({ error: 'Failed to fetch posts' });
  }
});

/**
 * GET /api/accounts
 * Returns tracked accounts for monitoring
 */
app.get('/api/accounts', async (req: Request, res: Response) => {
  try {
    const category = req.query.category as string | undefined;
    const platform = req.query.platform as string | undefined;
    
    // Ensure accounts directory exists
    await fs.mkdir(path.dirname(ACCOUNTS_FILE), { recursive: true });
    
    const data = await readJSON<{ accounts: TrackedAccount[] }>(ACCOUNTS_FILE);
    let accounts = data?.accounts ?? [];
    
    // Apply filters
    if (category) {
      accounts = accounts.filter(a => a.category === category);
    }
    if (platform) {
      accounts = accounts.filter(a => a.platform === platform);
    }
    
    // Group by category
    const byCategory = accounts.reduce((acc, account) => {
      acc[account.category] = acc[account.category] || [];
      acc[account.category].push(account);
      return acc;
    }, {} as Record<string, TrackedAccount[]>);
    
    res.json({
      accounts,
      byCategory,
      summary: {
        total: accounts.length,
        competitors: byCategory.competitor?.length ?? 0,
        vcs: byCategory.vc?.length ?? 0,
        kols: byCategory.kol?.length ?? 0,
        whales: byCategory.whale?.length ?? 0
      }
    });
  } catch (error) {
    console.error('[Dashboard] Error fetching accounts:', error);
    res.status(500).json({ error: 'Failed to fetch accounts' });
  }
});

// Create HTTP server
const server = createServer(app);

// WebSocket server for real-time updates
const wss = new WebSocketServer({ server, path: '/ws' });

// Connected clients
const clients = new Set<WebSocket>();

wss.on('connection', (ws: WebSocket) => {
  console.log('[Dashboard] WebSocket client connected');
  clients.add(ws);
  
  // Send welcome message
  ws.send(JSON.stringify({
    type: 'connected',
    timestamp: new Date().toISOString()
  }));
  
  ws.on('close', () => {
    console.log('[Dashboard] WebSocket client disconnected');
    clients.delete(ws);
  });
  
  ws.on('error', (error) => {
    console.error('[Dashboard] WebSocket error:', error);
    clients.delete(ws);
  });
});

/**
 * Broadcast a message to all connected WebSocket clients
 */
export function broadcast(type: string, data: unknown): void {
  const message = JSON.stringify({ type, data, timestamp: new Date().toISOString() });
  
  for (const client of clients) {
    if (client.readyState === WebSocket.OPEN) {
      client.send(message);
    }
  }
}

/**
 * Notify clients of new metrics
 */
export function notifyMetricsUpdate(metrics: DailyAnalytics): void {
  broadcast('metrics_update', metrics);
}

/**
 * Notify clients of post updates
 */
export function notifyPostUpdate(post: Post): void {
  broadcast('post_update', post);
}

/**
 * Notify clients of new account activity
 */
export function notifyAccountActivity(account: TrackedAccount, activity: string): void {
  broadcast('account_activity', { account, activity });
}

/**
 * Start the dashboard server
 */
export function startServer(port: number = PORT): Promise<void> {
  return new Promise((resolve) => {
    server.listen(port, () => {
      console.log(`[Dashboard] Server running on http://localhost:${port}`);
      console.log(`[Dashboard] WebSocket available at ws://localhost:${port}/ws`);
      resolve();
    });
  });
}

/**
 * Stop the dashboard server
 */
export function stopServer(): Promise<void> {
  return new Promise((resolve, reject) => {
    // Close all WebSocket connections
    for (const client of clients) {
      client.close();
    }
    clients.clear();
    
    // Close HTTP server
    server.close((err) => {
      if (err) {
        reject(err);
      } else {
        console.log('[Dashboard] Server stopped');
        resolve();
      }
    });
  });
}

// Start server if run directly
const isMain = process.argv[1]?.endsWith('server.js') || 
               process.argv[1]?.endsWith('server.ts');
if (isMain) {
  startServer().catch(console.error);
}

export { app, server, wss };
