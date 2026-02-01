# Configuration Directory

Runtime configuration for Social Growth.

## settings.json
Main configuration file:
- Posting times and frequency
- Rate limits
- Notification preferences
- Tracked channels and accounts

## Environment Variables
Secrets are loaded from environment:
- `TWITTER_COOKIES` — X/Twitter auth cookies (via bird skill)
- `DISCORD_TOKEN` — Discord bot token
- `TELEGRAM_CHAT_ID` — Ali's Telegram for notifications

Never commit secrets to this directory.
