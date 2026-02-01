/**
 * Storage Layer Tests
 */

import { storage } from './storage.js';
import { randomUUID } from 'node:crypto';
import type { Post, TrackedAccount } from './types.js';

async function testPostStorage() {
  console.log('Testing Post Storage...');
  
  const testPost: Post = {
    id: randomUUID(),
    content: 'Test post content 🚀',
    media: [],
    platform: 'x',
    status: 'draft',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  
  // Create
  const created = await storage.posts.createDraft(testPost);
  console.log('  ✓ Created draft:', created.id);
  
  // Read
  const read = await storage.posts.getDraft(testPost.id);
  if (!read || read.content !== testPost.content) {
    throw new Error('Failed to read draft');
  }
  console.log('  ✓ Read draft');
  
  // Update
  const updated = await storage.posts.updateDraft(testPost.id, { 
    status: 'pending_review' 
  });
  if (!updated || updated.status !== 'pending_review') {
    throw new Error('Failed to update draft');
  }
  console.log('  ✓ Updated draft');
  
  // List
  const drafts = await storage.posts.listDrafts();
  if (!drafts.some(d => d.id === testPost.id)) {
    throw new Error('Draft not in list');
  }
  console.log('  ✓ Listed drafts');
  
  // Delete
  const deleted = await storage.posts.deleteDraft(testPost.id);
  if (!deleted) {
    throw new Error('Failed to delete draft');
  }
  console.log('  ✓ Deleted draft');
  
  console.log('Post Storage: PASSED ✓\n');
}

async function testTrackedAccounts() {
  console.log('Testing Tracked Accounts...');
  
  const testAccount: TrackedAccount = {
    handle: 'test_account_' + Date.now(),
    platform: 'x',
    category: 'competitor',
    addedAt: new Date().toISOString(),
    notifyOnActivity: true,
    engagementPriority: 5,
  };
  
  // Add
  const added = await storage.trackedAccounts.add(testAccount);
  console.log('  ✓ Added account:', added.handle);
  
  // Get all
  const all = await storage.trackedAccounts.getAll();
  if (!all.some(a => a.handle === testAccount.handle)) {
    throw new Error('Account not in list');
  }
  console.log('  ✓ Listed accounts');
  
  // Update
  const updated = await storage.trackedAccounts.update(
    testAccount.handle,
    'x',
    { notes: 'Test note' }
  );
  if (!updated || updated.notes !== 'Test note') {
    throw new Error('Failed to update account');
  }
  console.log('  ✓ Updated account');
  
  // Get by category
  const competitors = await storage.trackedAccounts.getByCategory('competitor');
  if (!competitors.some(a => a.handle === testAccount.handle)) {
    throw new Error('Account not found by category');
  }
  console.log('  ✓ Got by category');
  
  // Remove
  const removed = await storage.trackedAccounts.remove(testAccount.handle, 'x');
  if (!removed) {
    throw new Error('Failed to remove account');
  }
  console.log('  ✓ Removed account');
  
  console.log('Tracked Accounts: PASSED ✓\n');
}

async function testAnalytics() {
  console.log('Testing Analytics Storage...');
  
  const today = new Date().toISOString().split('T')[0];
  
  // Save daily
  await storage.analytics.saveDaily({
    date: today,
    platform: 'x',
    followers: { count: 1000, delta: 10 },
    impressions: { total: 5000, organic: 4500, promoted: 500 },
    engagementRate: 0.03,
    postsPublished: 3,
    topPosts: [],
    mentionsReceived: 5,
    mentionsLiked: 5,
    mentionsReplied: 2,
  });
  console.log('  ✓ Saved daily analytics');
  
  // Get daily
  const daily = await storage.analytics.getDaily(today);
  if (!daily || daily.date !== today) {
    throw new Error('Failed to get daily analytics');
  }
  console.log('  ✓ Retrieved daily analytics');
  
  console.log('Analytics Storage: PASSED ✓\n');
}

async function testBackup() {
  console.log('Testing Backup System...');
  
  // Create backup
  const backupPath = await storage.backup.create();
  console.log('  ✓ Created backup at:', backupPath);
  
  // List backups
  const backups = await storage.backup.list();
  if (backups.length === 0) {
    throw new Error('No backups found');
  }
  console.log('  ✓ Listed backups:', backups.length, 'found');
  
  console.log('Backup System: PASSED ✓\n');
}

// Run all tests
async function runTests() {
  console.log('='.repeat(50));
  console.log('Social Growth - Storage Layer Tests');
  console.log('='.repeat(50) + '\n');
  
  try {
    await testPostStorage();
    await testTrackedAccounts();
    await testAnalytics();
    await testBackup();
    
    console.log('='.repeat(50));
    console.log('ALL TESTS PASSED ✓');
    console.log('='.repeat(50));
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
    process.exit(1);
  }
}

runTests();
