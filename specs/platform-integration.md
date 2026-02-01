# Platform Integration Spec

## Platforms

### X (Twitter)
- Primary growth platform
- API access via bird skill (cookie-based)
- Content: Threads, announcements, articles (professional), memes/replies (degen)

### Discord
- Community platform
- Bot integration for auto-engagement
- Memes and degen content allowed

## API Integration

### X/Twitter
- Use existing `bird` skill for core operations
- Cookie-based auth (already configured)
- Operations needed:
  - Post tweets/threads
  - Like tweets
  - Reply to mentions
  - Search/monitor accounts
  - Fetch analytics

### Discord
- Bot token integration
- Webhook support for notifications
- Server/channel management

## Authentication

### X
- Cookies stored securely
- Refresh mechanism for session
- Rate limit awareness

### Discord
- Bot token in env
- OAuth2 for user actions (if needed)
