/**
 * Configuration System Tests
 */

import { ConfigManager } from './config.js';

async function testConfigWithEnv() {
  console.log('Testing Configuration System...');
  
  // Set required env var for testing
  process.env.TELEGRAM_CHAT_ID = 'test_chat_id_123';
  
  const manager = new ConfigManager();
  
  // Load config (should use defaults + env)
  const config = await manager.load();
  console.log('  ✓ Loaded config with defaults');
  
  // Check defaults
  if (config.postingSchedule.days.length !== 5) {
    throw new Error('Default days not set correctly');
  }
  console.log('  ✓ Defaults applied correctly');
  
  // Check env var was picked up
  if (config.notifications.telegramChatId !== 'test_chat_id_123') {
    throw new Error('Env var not picked up');
  }
  console.log('  ✓ Environment variable applied');
  
  // Test getSync
  const syncConfig = manager.getSync();
  if (syncConfig.notifications.telegramChatId !== config.notifications.telegramChatId) {
    throw new Error('getSync returned different config');
  }
  console.log('  ✓ getSync works');
  
  // Test update
  const updated = await manager.update({
    rateLimits: {
      ...config.rateLimits,
      postsPerDay: 15,
    },
  });
  if (updated.rateLimits.postsPerDay !== 15) {
    throw new Error('Update failed');
  }
  console.log('  ✓ Update works');
  
  // Test validation (should reject invalid values)
  let validationFailed = false;
  try {
    await manager.update({
      rateLimits: {
        ...config.rateLimits,
        postsPerDay: 999, // > max of 50
      },
    });
  } catch {
    validationFailed = true;
  }
  if (!validationFailed) {
    throw new Error('Validation should have failed for postsPerDay > 50');
  }
  console.log('  ✓ Validation rejects invalid values');
  
  // Test reset
  const reset = await manager.reset();
  if (reset.rateLimits.postsPerDay !== 10) {
    throw new Error('Reset did not restore defaults');
  }
  console.log('  ✓ Reset restores defaults');
  
  console.log('Configuration System: PASSED ✓\n');
}

async function testMissingRequiredConfig() {
  console.log('Testing Missing Required Config...');
  
  // Remove env var and delete config file
  delete process.env.TELEGRAM_CHAT_ID;
  
  // Delete the saved config file from previous test
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const configPath = path.resolve(import.meta.dirname, '../../config/settings.json');
  
  try {
    await fs.unlink(configPath);
  } catch {
    // File might not exist
  }
  
  const manager = new ConfigManager();
  
  let errorThrown = false;
  try {
    await manager.load();
  } catch (error) {
    if ((error as Error).message.includes('Missing required configuration')) {
      errorThrown = true;
    }
  }
  
  if (!errorThrown) {
    throw new Error('Should throw error when TELEGRAM_CHAT_ID is missing');
  }
  console.log('  ✓ Throws error for missing required config');
  
  console.log('Missing Required Config: PASSED ✓\n');
}

// Run all tests
async function runTests() {
  console.log('='.repeat(50));
  console.log('Social Growth - Configuration Tests');
  console.log('='.repeat(50) + '\n');
  
  try {
    await testConfigWithEnv();
    await testMissingRequiredConfig();
    
    console.log('='.repeat(50));
    console.log('ALL TESTS PASSED ✓');
    console.log('='.repeat(50));
  } catch (error) {
    console.error('\n❌ TEST FAILED:', error);
    process.exit(1);
  }
}

runTests();
