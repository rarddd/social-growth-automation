import { readFileSync } from 'fs';
import { Config } from './types.js';

const CONFIG_PATH = 'config/settings.json';

let cachedConfig: Config | null = null;

function loadConfig(): Config {
  const raw = readFileSync(CONFIG_PATH, 'utf-8');
  const config = JSON.parse(raw) as Config;
  
  // Validate required fields
  if (!config.posting_times?.slots?.length) {
    throw new Error('Config missing posting_times');
  }
  if (!config.rate_limits) {
    throw new Error('Config missing rate_limits');
  }
  if (!config.notification_prefs) {
    throw new Error('Config missing notification_prefs');
  }
  
  // Environment variable overrides for secrets
  if (process.env.DASHBOARD_PORT) {
    config.dashboard.port = parseInt(process.env.DASHBOARD_PORT, 10);
  }
  
  return config;
}

export function getConfig(): Config {
  if (!cachedConfig) {
    cachedConfig = loadConfig();
  }
  return cachedConfig;
}

export function reloadConfig(): Config {
  cachedConfig = null;
  return getConfig();
}
