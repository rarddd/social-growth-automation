# Content Management Spec

## Content Types

### Professional Content
- **Threads** — Long-form educational/insight content
- **Announcements** — Product updates, milestones
- **Articles** — Blog posts, research

### Degen Content
- **Memes** — Crypto/DeFi humor
- **Engagement replies** — Quick, witty responses
- **Shitposts** — Community banter

## Content Calendar

### Scheduling Requirements
- Schedule 2+ weeks ahead
- Optimal posting times from analytics
- Mix of content types
- Avoid posting during dead hours

### Posting Cadence (Initial Targets)
- X: 3-5 posts/day
- Discord: As needed for community

## Approval Workflow

**CRITICAL CONSTRAINT:**
- NEVER post without Ali's approval
- Ping Ali for review before any post goes live
- Queue system: draft → review → scheduled → posted

### Draft Queue
- Store drafts in `content/drafts/`
- Include: content, media, scheduled_time, platform
- Status: draft | pending_review | approved | scheduled | posted

### Notification Flow
1. System generates/schedules draft
2. Ping Ali via Telegram with preview
3. Ali approves/edits/rejects
4. If approved → schedule for posting
5. Post at scheduled time
6. Confirm in Telegram

## Content Generation

### Sources
- Ali's notes and ideas
- Trending topics in crypto/DeFi
- Competitor content (inspiration, not copying)
- Community questions/discussions

### AI Assistance
- Draft generation with persona
- Thread expansion from bullet points
- Meme caption suggestions
- Hashtag optimization
