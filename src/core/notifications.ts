/**
 * Social Growth Automation - Notification System
 * Sends notifications to Telegram via OpenClaw message tool
 */

import { exec } from 'node:child_process';
import { promisify } from 'node:util';
import type { NotificationType, Post, Mention } from './types.js';
import { getConfig } from './config.js';

const execAsync = promisify(exec);

// ============================================
// Types
// ============================================

interface TelegramButton {
  text: string;
  callbackData: string;
}

interface NotificationOptions {
  /** Override chat ID (uses config default otherwise) */
  chatId?: string;
  /** Parse mode: Markdown or HTML */
  parseMode?: 'Markdown' | 'HTML';
  /** Disable link previews */
  disablePreview?: boolean;
  /** Send silently (no notification sound) */
  silent?: boolean;
  /** Inline keyboard buttons */
  buttons?: TelegramButton[][];
}

// ============================================
// Message Formatting
// ============================================

/**
 * Escape special characters for Telegram MarkdownV2
 */
function escapeMarkdown(text: string): string {
  return text.replace(/([_*\[\]()~`>#+\-=|{}.!\\])/g, '\\$1');
}

/**
 * Format a post for preview
 */
function formatPostPreview(post: Post): string {
  const content = post.content.length > 200 
    ? post.content.slice(0, 200) + '...' 
    : post.content;
  
  const mediaInfo = post.media.length > 0 
    ? `\n📎 ${post.media.length} media attachment(s)` 
    : '';
  
  const scheduledInfo = post.scheduledTime 
    ? `\n⏰ Scheduled: ${new Date(post.scheduledTime).toLocaleString()}` 
    : '';
  
  return `📝 *Content:*\n${escapeMarkdown(content)}${mediaInfo}${scheduledInfo}`;
}

/**
 * Format a mention for notification
 */
function formatMention(mention: Mention): string {
  const classification = {
    praise: '😊 Praise',
    support_question: '❓ Support Question',
    criticism: '😤 Criticism',
    spam: '🚫 Spam',
    other: '💬 Other',
  }[mention.classification];
  
  return `*From:* @${escapeMarkdown(mention.authorHandle)}
*Type:* ${classification}
*Content:* ${escapeMarkdown(mention.content.slice(0, 150))}${mention.content.length > 150 ? '...' : ''}`;
}

// ============================================
// OpenClaw Message Integration
// ============================================

/**
 * Send a message via OpenClaw CLI
 * Uses: openclaw message send --target <chatId> --message <text>
 */
async function sendViaOpenClaw(
  chatId: string,
  message: string,
  options: NotificationOptions = {}
): Promise<boolean> {
  try {
    // Build the command - use JSON for complex messages
    const args = [
      'openclaw',
      'message',
      'send',
      '--target', chatId,
      '--message', JSON.stringify(message),
    ];
    
    if (options.silent) {
      args.push('--silent');
    }
    
    // For inline buttons, we'd need to use the message tool's button support
    // This depends on OpenClaw's specific implementation
    
    const command = args.join(' ');
    
    // Execute the command
    const { stdout, stderr } = await execAsync(command, {
      timeout: 30000,
      maxBuffer: 1024 * 1024,
    });
    
    if (stderr && !stderr.includes('warning')) {
      console.error('OpenClaw warning:', stderr);
    }
    
    return true;
  } catch (error) {
    console.error('Failed to send via OpenClaw:', error);
    return false;
  }
}

// ============================================
// Notification Functions
// ============================================

export const notifications = {
  /**
   * Send a raw message
   */
  async send(
    message: string,
    options: NotificationOptions = {}
  ): Promise<boolean> {
    const config = await getConfig();
    const chatId = options.chatId || config.notifications.telegramChatId;
    
    return sendViaOpenClaw(chatId, message, options);
  },

  /**
   * Send an approval request for a post
   */
  async sendApprovalRequest(post: Post): Promise<boolean> {
    const preview = formatPostPreview(post);
    
    const message = `🔔 *Approval Request*

${preview}

Please review and approve/reject this post\\.
Draft ID: \`${escapeMarkdown(post.id)}\``;

    // Note: Inline buttons would require direct Telegram API integration
    // For now, the user can reply with approve/reject commands
    return this.send(message);
  },

  /**
   * Send a post success notification
   */
  async sendPostSuccess(post: Post): Promise<boolean> {
    const message = `✅ *Post Published Successfully*

${formatPostPreview(post)}

Platform ID: \`${escapeMarkdown(post.platformId || 'unknown')}\`
Posted at: ${new Date().toLocaleString()}`;

    return this.send(message);
  },

  /**
   * Send a post failure notification
   */
  async sendPostFailure(post: Post, error: string): Promise<boolean> {
    const message = `❌ *Post Failed*

${formatPostPreview(post)}

*Error:* ${escapeMarkdown(error)}

Draft ID: \`${escapeMarkdown(post.id)}\``;

    return this.send(message);
  },

  /**
   * Send a high engagement alert
   */
  async sendHighEngagementAlert(post: Post): Promise<boolean> {
    const metrics = post.metrics;
    if (!metrics) return false;
    
    const message = `🔥 *High Engagement Alert*

Your post is performing well\\!

📊 *Metrics:*
• Impressions: ${metrics.impressions.toLocaleString()}
• Likes: ${metrics.likes.toLocaleString()}
• Retweets: ${metrics.retweets.toLocaleString()}
• Replies: ${metrics.replies.toLocaleString()}
• Engagement Rate: ${(metrics.engagementRate * 100).toFixed(2)}%

*Content:* ${escapeMarkdown(post.content.slice(0, 100))}${post.content.length > 100 ? '...' : ''}`;

    return this.send(message);
  },

  /**
   * Send a low engagement alert
   */
  async sendLowEngagementAlert(
    post: Post,
    suggestions: string[]
  ): Promise<boolean> {
    const metrics = post.metrics;
    if (!metrics) return false;
    
    const suggestionList = suggestions
      .map((s, i) => `${i + 1}\\. ${escapeMarkdown(s)}`)
      .join('\n');
    
    const message = `📉 *Low Engagement Alert*

Your recent post is underperforming\\.

📊 *Current Metrics:*
• Impressions: ${metrics.impressions.toLocaleString()}
• Engagement Rate: ${(metrics.engagementRate * 100).toFixed(2)}%

💡 *Suggestions:*
${suggestionList}`;

    return this.send(message);
  },

  /**
   * Send a mention alert
   */
  async sendMentionAlert(mention: Mention): Promise<boolean> {
    const formatted = formatMention(mention);
    
    const suggestedReply = mention.suggestedReply 
      ? `\n\n💬 *Suggested Reply:*\n${escapeMarkdown(mention.suggestedReply)}` 
      : '';
    
    const message = `💬 *New Mention*

${formatted}${suggestedReply}

Mention ID: \`${escapeMarkdown(mention.id)}\``;

    return this.send(message);
  },

  /**
   * Send account activity notification
   */
  async sendAccountActivity(
    handle: string,
    activity: string,
    details: string
  ): Promise<boolean> {
    const message = `👀 *Account Activity*

*Account:* @${escapeMarkdown(handle)}
*Activity:* ${escapeMarkdown(activity)}

${escapeMarkdown(details)}`;

    return this.send(message);
  },

  /**
   * Send daily digest
   */
  async sendDailyDigest(data: {
    date: string;
    followerDelta: number;
    impressions: number;
    engagementRate: number;
    postsPublished: number;
    topPostContent?: string;
    topPostEngagement?: number;
    actionItems: string[];
  }): Promise<boolean> {
    const trend = data.followerDelta >= 0 ? '📈' : '📉';
    const deltaStr = data.followerDelta >= 0 
      ? `\\+${data.followerDelta}` 
      : data.followerDelta.toString();
    
    const topPost = data.topPostContent 
      ? `\n\n🏆 *Top Post:*\n${escapeMarkdown(data.topPostContent.slice(0, 100))}${data.topPostContent.length > 100 ? '...' : ''}\nEngagement: ${((data.topPostEngagement || 0) * 100).toFixed(2)}%`
      : '';
    
    const actions = data.actionItems.length > 0
      ? `\n\n📋 *Action Items:*\n${data.actionItems.map(a => `• ${escapeMarkdown(a)}`).join('\n')}`
      : '';
    
    const message = `📊 *Daily Digest \\- ${escapeMarkdown(data.date)}*

${trend} *Followers:* ${deltaStr}
👁️ *Impressions:* ${data.impressions.toLocaleString()}
💬 *Engagement Rate:* ${(data.engagementRate * 100).toFixed(2)}%
📝 *Posts Published:* ${data.postsPublished}${topPost}${actions}`;

    return this.send(message);
  },

  /**
   * Send error notification
   */
  async sendError(
    context: string,
    error: string,
    severity: 'low' | 'medium' | 'high' = 'medium'
  ): Promise<boolean> {
    const severityEmoji = {
      low: '⚠️',
      medium: '🚨',
      high: '🔴',
    }[severity];
    
    const message = `${severityEmoji} *Error: ${escapeMarkdown(context)}*

*Details:* ${escapeMarkdown(error)}

*Time:* ${new Date().toLocaleString()}
*Severity:* ${severity.toUpperCase()}`;

    return this.send(message);
  },

  /**
   * Send a simple text notification
   */
  async sendText(text: string): Promise<boolean> {
    return this.send(escapeMarkdown(text));
  },
};

// ============================================
// Export
// ============================================

export default notifications;
