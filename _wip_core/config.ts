/**
 * Social Growth Automation - Configuration System
 * Loads, validates, and manages configuration with defaults and env var support
 */

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { z } from 'zod';
import type { Config } from './types.js';

// ============================================
// Zod Schemas for Validation
// ============================================

const PostingScheduleSchema = z.object({
  days: z.array(z.number().min(0).max(6)).default([1, 2, 3, 4, 5]), // Mon-Fri
  times: z.array(z.string().regex(/^\d{2}:\d{2}$/)).default(['09:00', '14:00', '19:00']),
});

const RateLimitsSchema = z.object({
  postsPerDay: z.number().min(1).max(50).default(10),
  likesPerHour: z.number().min(1).max(500).default(100),
  apiCooldownSeconds: z.number().min(1).max(60).default(5),
});

const NotificationPreferencesSchema = z.object({
  telegramChatId: z.string().min(1),
  dailyDigest: z.boolean().default(true),
  dailyDigestTime: z.string().regex(/^\d{2}:\d{2}$/).default('09:00'),
  highEngagementAlert: z.boolean().default(true),
  highEngagementThreshold: z.number().min(0).max(1).default(0.05),
});

const WarmupSchema = z.object({
  enabled: z.boolean().default(true),
  minutesBefore: z.number().min(5).max(60).default(20),
  minLikes: z.number().min(1).max(50).default(5),
  maxLikes: z.number().min(1).max(50).default(10),
});

const MentionMonitoringSchema = z.object({
  enabled: z.boolean().default(true),
  pollIntervalMinutes: z.number().min(1).max(60).default(5),
  autoLike: z.boolean().default(true),
});

const ConfigSchema = z.object({
  postingSchedule: PostingScheduleSchema.default({}),
  rateLimits: RateLimitsSchema.default({}),
  notifications: NotificationPreferencesSchema,
  warmup: WarmupSchema.default({}),
  mentionMonitoring: MentionMonitoringSchema.default({}),
});

// ============================================
// Default Configuration
// ============================================

const DEFAULT_CONFIG: Omit<Config, 'notifications'> = {
  postingSchedule: {
    days: [1, 2, 3, 4, 5], // Monday through Friday
    times: ['09:00', '14:00', '19:00'], // Morning, afternoon, evening
  },
  rateLimits: {
    postsPerDay: 10,
    likesPerHour: 100,
    apiCooldownSeconds: 5,
  },
  warmup: {
    enabled: true,
    minutesBefore: 20,
    minLikes: 5,
    maxLikes: 10,
  },
  mentionMonitoring: {
    enabled: true,
    pollIntervalMinutes: 5,
    autoLike: true,
  },
};

// ============================================
// Environment Variables
// ============================================

interface EnvVars {
  /** Telegram chat ID for notifications (required) */
  TELEGRAM_CHAT_ID?: string;
  /** Twitter/X auth cookies path (optional, used by bird skill) */
  TWITTER_COOKIES?: string;
  /** Discord bot token (optional) */
  DISCORD_TOKEN?: string;
  /** Override daily digest time */
  DAILY_DIGEST_TIME?: string;
  /** Override high engagement threshold */
  HIGH_ENGAGEMENT_THRESHOLD?: string;
}

/**
 * Load and validate environment variables
 */
function getEnvVars(): EnvVars {
  return {
    TELEGRAM_CHAT_ID: process.env.TELEGRAM_CHAT_ID,
    TWITTER_COOKIES: process.env.TWITTER_COOKIES,
    DISCORD_TOKEN: process.env.DISCORD_TOKEN,
    DAILY_DIGEST_TIME: process.env.DAILY_DIGEST_TIME,
    HIGH_ENGAGEMENT_THRESHOLD: process.env.HIGH_ENGAGEMENT_THRESHOLD,
  };
}

// ============================================
// Configuration Manager
// ============================================

const CONFIG_PATH = path.resolve(import.meta.dirname, '../../config/settings.json');

export class ConfigManager {
  private config: Config | null = null;
  private loaded = false;

  /**
   * Load configuration from file and environment
   * Merges: defaults < file < environment
   */
  async load(): Promise<Config> {
    const env = getEnvVars();
    
    // Start with defaults
    let fileConfig: Partial<Config> = {};
    
    // Try to load from file
    try {
      const content = await fs.readFile(CONFIG_PATH, 'utf-8');
      fileConfig = JSON.parse(content);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        throw new Error(`Failed to read config: ${(error as Error).message}`);
      }
      // File doesn't exist - will use defaults + env
    }
    
    // Determine telegram chat ID (required)
    const telegramChatId = env.TELEGRAM_CHAT_ID || fileConfig.notifications?.telegramChatId;
    
    if (!telegramChatId) {
      throw new Error(
        'Missing required configuration: TELEGRAM_CHAT_ID environment variable or notifications.telegramChatId in settings.json'
      );
    }
    
    // Build merged config
    const merged: Config = {
      postingSchedule: {
        ...DEFAULT_CONFIG.postingSchedule,
        ...fileConfig.postingSchedule,
      },
      rateLimits: {
        ...DEFAULT_CONFIG.rateLimits,
        ...fileConfig.rateLimits,
      },
      notifications: {
        telegramChatId,
        dailyDigest: fileConfig.notifications?.dailyDigest ?? true,
        dailyDigestTime: env.DAILY_DIGEST_TIME || 
          fileConfig.notifications?.dailyDigestTime || 
          '09:00',
        highEngagementAlert: fileConfig.notifications?.highEngagementAlert ?? true,
        highEngagementThreshold: env.HIGH_ENGAGEMENT_THRESHOLD 
          ? parseFloat(env.HIGH_ENGAGEMENT_THRESHOLD)
          : fileConfig.notifications?.highEngagementThreshold ?? 0.05,
      },
      warmup: {
        ...DEFAULT_CONFIG.warmup,
        ...fileConfig.warmup,
      },
      mentionMonitoring: {
        ...DEFAULT_CONFIG.mentionMonitoring,
        ...fileConfig.mentionMonitoring,
      },
    };
    
    // Validate with Zod
    const result = ConfigSchema.safeParse(merged);
    if (!result.success) {
      const errors = result.error.errors
        .map(e => `  - ${e.path.join('.')}: ${e.message}`)
        .join('\n');
      throw new Error(`Invalid configuration:\n${errors}`);
    }
    
    this.config = result.data;
    this.loaded = true;
    return this.config;
  }

  /**
   * Get current configuration (loads if not already loaded)
   */
  async get(): Promise<Config> {
    if (!this.loaded) {
      return this.load();
    }
    return this.config!;
  }

  /**
   * Get configuration synchronously (throws if not loaded)
   */
  getSync(): Config {
    if (!this.loaded || !this.config) {
      throw new Error('Configuration not loaded. Call load() first.');
    }
    return this.config;
  }

  /**
   * Update configuration and save to file
   */
  async update(updates: Partial<Config>): Promise<Config> {
    const current = await this.get();
    
    const merged: Config = {
      postingSchedule: { ...current.postingSchedule, ...updates.postingSchedule },
      rateLimits: { ...current.rateLimits, ...updates.rateLimits },
      notifications: { ...current.notifications, ...updates.notifications },
      warmup: { ...current.warmup, ...updates.warmup },
      mentionMonitoring: { ...current.mentionMonitoring, ...updates.mentionMonitoring },
    };
    
    // Validate
    const result = ConfigSchema.safeParse(merged);
    if (!result.success) {
      const errors = result.error.errors
        .map(e => `  - ${e.path.join('.')}: ${e.message}`)
        .join('\n');
      throw new Error(`Invalid configuration:\n${errors}`);
    }
    
    // Save to file
    await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
    await fs.writeFile(CONFIG_PATH, JSON.stringify(result.data, null, 2));
    
    this.config = result.data;
    return this.config;
  }

  /**
   * Save current configuration to file
   */
  async save(): Promise<void> {
    if (!this.config) {
      throw new Error('No configuration to save');
    }
    await fs.mkdir(path.dirname(CONFIG_PATH), { recursive: true });
    await fs.writeFile(CONFIG_PATH, JSON.stringify(this.config, null, 2));
  }

  /**
   * Reset configuration to defaults (keeps required fields)
   */
  async reset(): Promise<Config> {
    const env = getEnvVars();
    const telegramChatId = env.TELEGRAM_CHAT_ID || this.config?.notifications.telegramChatId;
    
    if (!telegramChatId) {
      throw new Error('Cannot reset: TELEGRAM_CHAT_ID is required');
    }
    
    this.config = {
      ...DEFAULT_CONFIG,
      notifications: {
        telegramChatId,
        dailyDigest: true,
        dailyDigestTime: '09:00',
        highEngagementAlert: true,
        highEngagementThreshold: 0.05,
      },
    };
    
    await this.save();
    return this.config;
  }

  /**
   * Check if configuration is valid
   */
  isLoaded(): boolean {
    return this.loaded && this.config !== null;
  }
}

// ============================================
// Singleton Instance
// ============================================

export const configManager = new ConfigManager();

/**
 * Convenience function to get configuration
 */
export async function getConfig(): Promise<Config> {
  return configManager.get();
}

/**
 * Convenience function to get configuration synchronously
 * Only use after initial load
 */
export function getConfigSync(): Config {
  return configManager.getSync();
}

export default configManager;
