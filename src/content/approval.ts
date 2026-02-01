/**
 * Approval Request Flow
 * 
 * Handles content approval workflow via Telegram.
 * NEVER auto-posts - always requires explicit human approval.
 */

import path from 'path';
import { Draft, DraftStatus } from '../core/types.js';
import { readJSON, updateJSON } from '../core/storage.js';
import { formatApprovalRequest, NotificationOptions } from '../core/notify.js';

const DRAFTS_DIR = 'data/content/drafts';
const APPROVAL_LOG = 'data/content/approval-log.json';

export type ApprovalAction = 'approve' | 'edit' | 'reject';

export interface ApprovalRequest {
  draftId: string;
  requestedAt: string;
  messageId?: string;
  chatId?: string;
}

export interface ApprovalLogEntry {
  draftId: string;
  action: ApprovalAction;
  timestamp: string;
  previousStatus: DraftStatus;
  newStatus: DraftStatus;
}

export interface ApprovalLog {
  entries: ApprovalLogEntry[];
}

/**
 * Get draft by ID
 */
async function getDraft(draftId: string): Promise<Draft | null> {
  const filePath = path.join(DRAFTS_DIR, `${draftId}.json`);
  return readJSON<Draft>(filePath);
}

/**
 * Update draft status
 */
async function updateDraftStatus(
  draftId: string,
  status: DraftStatus
): Promise<Draft | null> {
  const filePath = path.join(DRAFTS_DIR, `${draftId}.json`);
  return updateJSON<Draft>(filePath, (draft) => {
    if (!draft) throw new Error(`Draft not found: ${draftId}`);
    return {
      ...draft,
      status,
      updated_at: new Date().toISOString()
    };
  });
}

/**
 * Log an approval action
 */
async function logApprovalAction(
  draftId: string,
  action: ApprovalAction,
  previousStatus: DraftStatus,
  newStatus: DraftStatus
): Promise<void> {
  await updateJSON<ApprovalLog>(APPROVAL_LOG, (log) => ({
    entries: [
      ...(log?.entries || []),
      {
        draftId,
        action,
        timestamp: new Date().toISOString(),
        previousStatus,
        newStatus
      }
    ]
  }));
}

/**
 * Request approval for a draft via Telegram.
 * 
 * Formats the draft content and sends it with inline buttons:
 * ✅ Approve - Mark as approved and ready for scheduling
 * ✏️ Edit - Request edits (keeps in draft status)
 * ❌ Reject - Reject the content
 * 
 * @param draftId - The ID of the draft to request approval for
 * @returns The formatted notification options for sending via Telegram
 * @throws Error if draft not found or already processed
 */
export async function requestApproval(draftId: string): Promise<NotificationOptions> {
  const draft = await getDraft(draftId);
  
  if (!draft) {
    throw new Error(`Draft not found: ${draftId}`);
  }
  
  // Prevent re-requesting approval for already processed drafts
  if (draft.status === 'approved' || draft.status === 'posted' || draft.status === 'rejected') {
    throw new Error(`Draft ${draftId} has already been processed (status: ${draft.status})`);
  }
  
  // Update status to pending_review
  await updateDraftStatus(draftId, 'pending_review');
  
  // Format the approval request with inline buttons
  const notification = formatApprovalRequest({
    id: draft.id,
    content: draft.content,
    scheduled_time: draft.scheduled_time,
    platform: draft.platform
  });
  
  console.log(`[Approval] Requesting approval for draft ${draftId}`);
  console.log(`[Approval] Buttons: ✅ Approve | ✏️ Edit | ❌ Reject`);
  
  // Note: The actual sending happens via OpenClaw message tool
  // This returns the formatted payload for integration
  return notification;
}

/**
 * Handle approval response from Telegram callback.
 * 
 * IMPORTANT: This function NEVER auto-posts content.
 * - 'approve' marks the draft as approved (ready for manual posting or scheduling)
 * - 'edit' keeps the draft in pending status for edits
 * - 'reject' marks the draft as rejected
 * 
 * @param draftId - The ID of the draft being responded to
 * @param action - The action taken (approve, edit, reject)
 * @returns Object containing the result message and updated draft
 */
export async function handleApprovalResponse(
  draftId: string,
  action: ApprovalAction
): Promise<{ message: string; draft: Draft }> {
  const draft = await getDraft(draftId);
  
  if (!draft) {
    throw new Error(`Draft not found: ${draftId}`);
  }
  
  const previousStatus = draft.status;
  let newStatus: DraftStatus;
  let message: string;
  
  switch (action) {
    case 'approve':
      // Mark as approved - ready for scheduling/posting
      // NEVER auto-post - human must explicitly trigger posting
      newStatus = 'approved';
      message = `✅ Draft approved! Ready for scheduling.\n\nContent will NOT be posted automatically. Use the posting flow to publish.`;
      console.log(`[Approval] Draft ${draftId} APPROVED - awaiting manual post`);
      break;
      
    case 'edit':
      // Keep in pending_review, await edits
      newStatus = 'pending_review';
      message = `✏️ Edit requested. Please provide your changes.\n\nThe draft remains in pending review status.`;
      console.log(`[Approval] Draft ${draftId} - edit requested`);
      break;
      
    case 'reject':
      // Mark as rejected
      newStatus = 'rejected';
      message = `❌ Draft rejected. It will not be posted.`;
      console.log(`[Approval] Draft ${draftId} REJECTED`);
      break;
      
    default:
      throw new Error(`Invalid action: ${action}`);
  }
  
  // Update draft status
  const updatedDraft = await updateDraftStatus(draftId, newStatus);
  
  if (!updatedDraft) {
    throw new Error(`Failed to update draft ${draftId}`);
  }
  
  // Log the action
  await logApprovalAction(draftId, action, previousStatus, newStatus);
  
  return { message, draft: updatedDraft };
}

/**
 * Parse callback data from Telegram button press.
 * 
 * Expected format: action_draftId (e.g., "approve_abc123")
 */
export function parseCallbackData(callbackData: string): { action: ApprovalAction; draftId: string } | null {
  const match = callbackData.match(/^(approve|edit|reject)_(.+)$/);
  if (!match) return null;
  
  return {
    action: match[1] as ApprovalAction,
    draftId: match[2]
  };
}

/**
 * Get pending approval requests
 */
export async function getPendingApprovals(): Promise<string[]> {
  // This would scan the drafts directory for pending items
  // Implementation depends on how drafts are stored/indexed
  console.log('[Approval] Checking for pending approvals...');
  return [];
}
