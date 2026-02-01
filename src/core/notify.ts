export type NotificationType = 'approval_request' | 'alert' | 'digest';

export interface NotificationOptions {
  type: NotificationType;
  title: string;
  body: string;
  buttons?: Array<{ text: string; callback_data: string }>;
}

export function formatApprovalRequest(draft: {
  id: string;
  content: string;
  scheduled_time?: string;
  platform: string;
}): NotificationOptions {
  return {
    type: 'approval_request',
    title: '📝 Content Approval Required',
    body: `**Platform:** ${draft.platform}
**Scheduled:** ${draft.scheduled_time || 'Not scheduled'}

---
${draft.content.slice(0, 500)}${draft.content.length > 500 ? '...' : ''}
---`,
    buttons: [
      { text: '✅ Approve', callback_data: `approve_${draft.id}` },
      { text: '✏️ Edit', callback_data: `edit_${draft.id}` },
      { text: '❌ Reject', callback_data: `reject_${draft.id}` }
    ]
  };
}

export function formatAlert(message: string, severity: 'info' | 'warning' | 'urgent'): NotificationOptions {
  const emoji = severity === 'urgent' ? '🚨' : severity === 'warning' ? '⚠️' : 'ℹ️';
  return {
    type: 'alert',
    title: `${emoji} Alert`,
    body: message
  };
}

export function formatDigest(sections: Array<{ title: string; content: string }>): NotificationOptions {
  const body = sections.map(s => `**${s.title}**\n${s.content}`).join('\n\n');
  return {
    type: 'digest',
    title: '📊 Daily Digest',
    body
  };
}

// Note: Actual sending uses OpenClaw message tool - this formats the payload
export async function sendNotification(options: NotificationOptions): Promise<void> {
  // Integration point for OpenClaw message tool
  console.log('[Notification]', options.type, options.title);
}
