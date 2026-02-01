import { promises as fs } from 'fs';
import path from 'path';
import { readJSON, writeJSON, deleteJSON } from '../core/storage.js';
import type { Draft, DraftStatus, DraftFilter } from '../core/types.js';

const DRAFTS_DIR = 'data/content/drafts';

// Valid state transitions: draft → pending_review → approved → scheduled → posted
// Also supports: pending_review → rejected, rejected → draft (for rework)
const VALID_TRANSITIONS: Record<DraftStatus, DraftStatus[]> = {
  draft: ['pending_review'],
  pending_review: ['approved', 'rejected', 'draft'], // Can approve, reject, or send back
  approved: ['scheduled'],
  scheduled: ['posted', 'approved'], // Can unschedule back to approved
  posted: [], // Terminal state
  rejected: ['draft'] // Can rework rejected drafts
};

function generateId(): string {
  const timestamp = Date.now().toString(36);
  const random = Math.random().toString(36).substring(2, 8);
  return `draft_${timestamp}_${random}`;
}

function getDraftPath(id: string): string {
  return path.join(DRAFTS_DIR, `${id}.json`);
}

function isValidTransition(from: DraftStatus, to: DraftStatus): boolean {
  return VALID_TRANSITIONS[from].includes(to);
}

export interface CreateDraftData {
  content: string;
  media?: string[];
  platform: 'x' | 'discord';
  scheduled_time?: string;
}

export async function createDraft(data: CreateDraftData): Promise<Draft> {
  const now = new Date().toISOString();
  const draft: Draft = {
    id: generateId(),
    content: data.content,
    media: data.media || [],
    platform: data.platform,
    status: 'draft',
    scheduled_time: data.scheduled_time,
    created_at: now,
    updated_at: now
  };

  await writeJSON(getDraftPath(draft.id), draft);
  return draft;
}

export async function getDraft(id: string): Promise<Draft | null> {
  return readJSON<Draft>(getDraftPath(id));
}

export interface UpdateDraftData {
  content?: string;
  media?: string[];
  platform?: 'x' | 'discord';
  status?: DraftStatus;
  scheduled_time?: string;
}

export async function updateDraft(id: string, data: UpdateDraftData): Promise<Draft | null> {
  const existing = await getDraft(id);
  if (!existing) {
    return null;
  }

  // Validate status transition if status is being changed
  if (data.status && data.status !== existing.status) {
    if (!isValidTransition(existing.status, data.status)) {
      throw new Error(
        `Invalid status transition: ${existing.status} → ${data.status}. ` +
        `Valid transitions from '${existing.status}': ${VALID_TRANSITIONS[existing.status].join(', ') || 'none'}`
      );
    }
  }

  const updated: Draft = {
    ...existing,
    ...data,
    id: existing.id, // Ensure ID cannot be changed
    created_at: existing.created_at, // Preserve creation time
    updated_at: new Date().toISOString()
  };

  await writeJSON(getDraftPath(id), updated);
  return updated;
}

export async function deleteDraft(id: string): Promise<boolean> {
  return deleteJSON(getDraftPath(id));
}

export async function listDrafts(filter?: DraftFilter): Promise<Draft[]> {
  const drafts: Draft[] = [];

  try {
    await fs.mkdir(DRAFTS_DIR, { recursive: true });
    const files = await fs.readdir(DRAFTS_DIR);

    for (const file of files) {
      if (!file.endsWith('.json') || file.endsWith('.backup')) {
        continue;
      }

      const draft = await readJSON<Draft>(path.join(DRAFTS_DIR, file));
      if (!draft) continue;

      // Apply filters
      if (filter?.status && draft.status !== filter.status) continue;
      if (filter?.platform && draft.platform !== filter.platform) continue;

      drafts.push(draft);
    }
  } catch (error) {
    // Directory doesn't exist yet - return empty array
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      throw error;
    }
  }

  // Sort by updated_at descending (newest first)
  return drafts.sort((a, b) => 
    new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime()
  );
}

// Convenience functions for common status transitions
export async function submitForReview(id: string): Promise<Draft | null> {
  return updateDraft(id, { status: 'pending_review' });
}

export async function approveDraft(id: string): Promise<Draft | null> {
  return updateDraft(id, { status: 'approved' });
}

export async function scheduleDraft(id: string, scheduledTime: string): Promise<Draft | null> {
  return updateDraft(id, { status: 'scheduled', scheduled_time: scheduledTime });
}

export async function markAsPosted(id: string): Promise<Draft | null> {
  return updateDraft(id, { status: 'posted' });
}

export async function sendBackToDraft(id: string): Promise<Draft | null> {
  return updateDraft(id, { status: 'draft' });
}

export async function rejectDraft(id: string): Promise<Draft | null> {
  return updateDraft(id, { status: 'rejected' });
}
