/**
 * Social Growth Automation - Storage Layer
 * CRUD operations for JSON files with locking and backups
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import lockfile from 'proper-lockfile';
import { format } from 'date-fns';
import type {
  Post,
  TrackedAccount,
  TrackedAccountsFile,
  DailyAnalytics,
  AccountAnalytics,
  Mention,
  Config,
  StorageMetadata,
} from './types.js';

// ============================================
// Constants
// ============================================

const DATA_DIR = path.resolve(import.meta.dirname, '../../data');
const CONFIG_DIR = path.resolve(import.meta.dirname, '../../config');

const PATHS = {
  // Analytics
  dailyAnalytics: (date: string) => path.join(DATA_DIR, 'analytics/daily', `${date}.json`),
  postAnalytics: (postId: string) => path.join(DATA_DIR, 'analytics/posts', `${postId}.json`),
  accountAnalytics: (handle: string) => path.join(DATA_DIR, 'analytics/accounts', `${handle}.json`),
  
  // Content
  draft: (draftId: string) => path.join(DATA_DIR, 'content/drafts', `${draftId}.json`),
  published: (postId: string) => path.join(DATA_DIR, 'content/published', `${postId}.json`),
  
  // Root data files
  trackedAccounts: path.join(DATA_DIR, 'tracked-accounts.json'),
  
  // Config
  settings: path.join(CONFIG_DIR, 'settings.json'),
  
  // Backups
  backupDir: (date: string) => path.join(DATA_DIR, 'backups', date),
} as const;

// ============================================
// File Operations (with locking)
// ============================================

interface LockOptions {
  retries?: number;
  stale?: number;
}

/**
 * Read a JSON file with optional locking
 */
async function readJsonFile<T>(
  filePath: string,
  defaultValue?: T,
  lock = false
): Promise<T> {
  try {
    // Ensure directory exists
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    
    let release: (() => Promise<void>) | null = null;
    
    if (lock) {
      try {
        release = await lockfile.lock(filePath, { 
          retries: 5,
          stale: 10000 
        });
      } catch {
        // File doesn't exist yet, can't lock
      }
    }
    
    try {
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(content) as T;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' && defaultValue !== undefined) {
        return defaultValue;
      }
      throw error;
    } finally {
      if (release) {
        await release();
      }
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT' && defaultValue !== undefined) {
      return defaultValue;
    }
    throw new Error(`Failed to read ${filePath}: ${(error as Error).message}`);
  }
}

/**
 * Write a JSON file with locking to prevent race conditions
 */
async function writeJsonFile<T>(
  filePath: string,
  data: T,
  lockOptions: LockOptions = {}
): Promise<void> {
  // Ensure directory exists
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  
  const { retries = 5, stale = 10000 } = lockOptions;
  
  // Create file if it doesn't exist (needed for locking)
  try {
    await fs.access(filePath);
  } catch {
    await fs.writeFile(filePath, '{}');
  }
  
  // Lock and write
  const release = await lockfile.lock(filePath, { retries, stale });
  
  try {
    const content = JSON.stringify(data, null, 2);
    await fs.writeFile(filePath, content, 'utf-8');
  } finally {
    await release();
  }
}

/**
 * Delete a JSON file
 */
async function deleteJsonFile(filePath: string): Promise<boolean> {
  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

/**
 * Check if a file exists
 */
async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

/**
 * List all JSON files in a directory
 */
async function listJsonFiles(dirPath: string): Promise<string[]> {
  try {
    await fs.mkdir(dirPath, { recursive: true });
    const files = await fs.readdir(dirPath);
    return files.filter(f => f.endsWith('.json'));
  } catch {
    return [];
  }
}

// ============================================
// Post Storage
// ============================================

export const posts = {
  /**
   * Create a new draft
   */
  async createDraft(post: Post): Promise<Post> {
    const filePath = PATHS.draft(post.id);
    await writeJsonFile(filePath, post);
    return post;
  },

  /**
   * Get a draft by ID
   */
  async getDraft(id: string): Promise<Post | null> {
    const filePath = PATHS.draft(id);
    if (!(await fileExists(filePath))) return null;
    return readJsonFile<Post>(filePath);
  },

  /**
   * Update a draft
   */
  async updateDraft(id: string, updates: Partial<Post>): Promise<Post | null> {
    const filePath = PATHS.draft(id);
    const existing = await this.getDraft(id);
    if (!existing) return null;
    
    const updated: Post = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    await writeJsonFile(filePath, updated);
    return updated;
  },

  /**
   * Delete a draft
   */
  async deleteDraft(id: string): Promise<boolean> {
    return deleteJsonFile(PATHS.draft(id));
  },

  /**
   * List all drafts
   */
  async listDrafts(): Promise<Post[]> {
    const files = await listJsonFiles(path.join(DATA_DIR, 'content/drafts'));
    const posts: Post[] = [];
    
    for (const file of files) {
      const post = await readJsonFile<Post>(path.join(DATA_DIR, 'content/drafts', file));
      posts.push(post);
    }
    
    return posts.sort((a, b) => 
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  },

  /**
   * Move draft to published
   */
  async publish(post: Post): Promise<Post> {
    // Delete draft
    await this.deleteDraft(post.id);
    
    // Save to published
    const publishedPath = PATHS.published(post.id);
    await writeJsonFile(publishedPath, post);
    
    return post;
  },

  /**
   * Get a published post
   */
  async getPublished(id: string): Promise<Post | null> {
    const filePath = PATHS.published(id);
    if (!(await fileExists(filePath))) return null;
    return readJsonFile<Post>(filePath);
  },

  /**
   * Update published post (e.g., metrics)
   */
  async updatePublished(id: string, updates: Partial<Post>): Promise<Post | null> {
    const filePath = PATHS.published(id);
    const existing = await this.getPublished(id);
    if (!existing) return null;
    
    const updated: Post = {
      ...existing,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    
    await writeJsonFile(filePath, updated);
    return updated;
  },

  /**
   * List all published posts
   */
  async listPublished(): Promise<Post[]> {
    const files = await listJsonFiles(path.join(DATA_DIR, 'content/published'));
    const posts: Post[] = [];
    
    for (const file of files) {
      const post = await readJsonFile<Post>(path.join(DATA_DIR, 'content/published', file));
      posts.push(post);
    }
    
    return posts.sort((a, b) => 
      new Date(b.postedTime || b.createdAt).getTime() - 
      new Date(a.postedTime || a.createdAt).getTime()
    );
  },
};

// ============================================
// Tracked Accounts Storage
// ============================================

export const trackedAccounts = {
  /**
   * Get all tracked accounts
   */
  async getAll(): Promise<TrackedAccount[]> {
    const data = await readJsonFile<TrackedAccountsFile>(
      PATHS.trackedAccounts,
      { accounts: [], lastUpdated: null }
    );
    return data.accounts;
  },

  /**
   * Add a tracked account
   */
  async add(account: TrackedAccount): Promise<TrackedAccount> {
    const data = await readJsonFile<TrackedAccountsFile>(
      PATHS.trackedAccounts,
      { accounts: [], lastUpdated: null }
    );
    
    // Check for duplicate
    const existing = data.accounts.find(
      a => a.handle === account.handle && a.platform === account.platform
    );
    if (existing) {
      throw new Error(`Account ${account.handle} on ${account.platform} already tracked`);
    }
    
    data.accounts.push(account);
    data.lastUpdated = new Date().toISOString();
    
    await writeJsonFile(PATHS.trackedAccounts, data);
    return account;
  },

  /**
   * Update a tracked account
   */
  async update(
    handle: string,
    platform: string,
    updates: Partial<TrackedAccount>
  ): Promise<TrackedAccount | null> {
    const data = await readJsonFile<TrackedAccountsFile>(
      PATHS.trackedAccounts,
      { accounts: [], lastUpdated: null }
    );
    
    const index = data.accounts.findIndex(
      a => a.handle === handle && a.platform === platform
    );
    if (index === -1) return null;
    
    data.accounts[index] = { ...data.accounts[index], ...updates };
    data.lastUpdated = new Date().toISOString();
    
    await writeJsonFile(PATHS.trackedAccounts, data);
    return data.accounts[index];
  },

  /**
   * Remove a tracked account
   */
  async remove(handle: string, platform: string): Promise<boolean> {
    const data = await readJsonFile<TrackedAccountsFile>(
      PATHS.trackedAccounts,
      { accounts: [], lastUpdated: null }
    );
    
    const originalLength = data.accounts.length;
    data.accounts = data.accounts.filter(
      a => !(a.handle === handle && a.platform === platform)
    );
    
    if (data.accounts.length === originalLength) return false;
    
    data.lastUpdated = new Date().toISOString();
    await writeJsonFile(PATHS.trackedAccounts, data);
    return true;
  },

  /**
   * Get accounts by category
   */
  async getByCategory(category: string): Promise<TrackedAccount[]> {
    const accounts = await this.getAll();
    return accounts.filter(a => a.category === category);
  },
};

// ============================================
// Analytics Storage
// ============================================

export const analytics = {
  /**
   * Save daily analytics
   */
  async saveDaily(data: DailyAnalytics): Promise<void> {
    const filePath = PATHS.dailyAnalytics(data.date);
    await writeJsonFile(filePath, data);
  },

  /**
   * Get daily analytics for a date
   */
  async getDaily(date: string): Promise<DailyAnalytics | null> {
    const filePath = PATHS.dailyAnalytics(date);
    if (!(await fileExists(filePath))) return null;
    return readJsonFile<DailyAnalytics>(filePath);
  },

  /**
   * Get daily analytics for a date range
   */
  async getDailyRange(startDate: string, endDate: string): Promise<DailyAnalytics[]> {
    const files = await listJsonFiles(path.join(DATA_DIR, 'analytics/daily'));
    const results: DailyAnalytics[] = [];
    
    for (const file of files) {
      const date = file.replace('.json', '');
      if (date >= startDate && date <= endDate) {
        const data = await readJsonFile<DailyAnalytics>(
          path.join(DATA_DIR, 'analytics/daily', file)
        );
        results.push(data);
      }
    }
    
    return results.sort((a, b) => a.date.localeCompare(b.date));
  },

  /**
   * Save post analytics
   */
  async savePostMetrics(postId: string, data: Post): Promise<void> {
    const filePath = PATHS.postAnalytics(postId);
    await writeJsonFile(filePath, data);
  },

  /**
   * Save account analytics snapshot
   */
  async saveAccountSnapshot(data: AccountAnalytics): Promise<void> {
    const filePath = PATHS.accountAnalytics(data.handle);
    await writeJsonFile(filePath, data);
  },

  /**
   * Get account analytics
   */
  async getAccountAnalytics(handle: string): Promise<AccountAnalytics | null> {
    const filePath = PATHS.accountAnalytics(handle);
    if (!(await fileExists(filePath))) return null;
    return readJsonFile<AccountAnalytics>(filePath);
  },
};

// ============================================
// Config Storage
// ============================================

export const config = {
  /**
   * Get configuration
   */
  async get(): Promise<Config | null> {
    if (!(await fileExists(PATHS.settings))) return null;
    return readJsonFile<Config>(PATHS.settings);
  },

  /**
   * Save configuration
   */
  async save(data: Config): Promise<void> {
    await writeJsonFile(PATHS.settings, data);
  },

  /**
   * Update configuration (partial)
   */
  async update(updates: Partial<Config>): Promise<Config | null> {
    const existing = await this.get();
    if (!existing) return null;
    
    const updated = { ...existing, ...updates };
    await this.save(updated);
    return updated;
  },
};

// ============================================
// Backup System
// ============================================

export const backup = {
  /**
   * Create a full backup of all data
   */
  async create(): Promise<string> {
    const date = format(new Date(), 'yyyy-MM-dd');
    const backupDir = PATHS.backupDir(date);
    
    await fs.mkdir(backupDir, { recursive: true });
    
    // Backup directories to copy
    const sources = [
      { src: path.join(DATA_DIR, 'analytics'), dest: path.join(backupDir, 'analytics') },
      { src: path.join(DATA_DIR, 'content'), dest: path.join(backupDir, 'content') },
    ];
    
    // Copy directories
    for (const { src, dest } of sources) {
      try {
        await fs.cp(src, dest, { recursive: true });
      } catch (error) {
        console.error(`Failed to backup ${src}:`, error);
      }
    }
    
    // Backup tracked accounts
    try {
      await fs.copyFile(
        PATHS.trackedAccounts,
        path.join(backupDir, 'tracked-accounts.json')
      );
    } catch {
      // File might not exist yet
    }
    
    // Backup config
    try {
      await fs.copyFile(
        PATHS.settings,
        path.join(backupDir, 'settings.json')
      );
    } catch {
      // File might not exist yet
    }
    
    // Write backup metadata
    const metadata: StorageMetadata = {
      version: '1.0.0',
      createdAt: new Date().toISOString(),
      lastBackup: new Date().toISOString(),
    };
    await writeJsonFile(path.join(backupDir, 'metadata.json'), metadata);
    
    return backupDir;
  },

  /**
   * List all backups
   */
  async list(): Promise<string[]> {
    const backupsDir = path.join(DATA_DIR, 'backups');
    try {
      await fs.mkdir(backupsDir, { recursive: true });
      const dirs = await fs.readdir(backupsDir);
      return dirs.sort().reverse(); // Most recent first
    } catch {
      return [];
    }
  },

  /**
   * Delete old backups (keep last N)
   */
  async cleanup(keepCount = 7): Promise<number> {
    const backups = await this.list();
    const toDelete = backups.slice(keepCount);
    
    let deleted = 0;
    for (const backup of toDelete) {
      try {
        await fs.rm(path.join(DATA_DIR, 'backups', backup), { recursive: true });
        deleted++;
      } catch (error) {
        console.error(`Failed to delete backup ${backup}:`, error);
      }
    }
    
    return deleted;
  },
};

// ============================================
// Utility exports
// ============================================

export const storage = {
  posts,
  trackedAccounts,
  analytics,
  config,
  backup,
  
  /** Get the data directory path */
  getDataDir: () => DATA_DIR,
  
  /** Get the config directory path */
  getConfigDir: () => CONFIG_DIR,
};

export default storage;
