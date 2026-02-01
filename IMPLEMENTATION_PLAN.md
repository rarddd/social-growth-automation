# Social Growth Automation — Implementation Plan

> **CRITICAL CONSTRAINTS (Never Violate)**
> - ❌ NEVER auto-reply on X
> - ❌ NEVER post without Ali's approval (ping via Telegram)
> - 📊 Priority metrics: Engagement rate > Impressions > Followers > Link clicks

---

## Phase 1: Core Infrastructure ✅ COMPLETE

Foundation: database schema, data storage, and API structure.

### 1.1 Create Data Directory Structure ✅
```
systems/social-growth/
├── data/
│   ├── analytics/
│   │   ├── daily/          # YYYY-MM-DD.json
│   │   ├── posts/          # <post_id>.json
│   │   └── accounts/       # <handle>.json
│   ├── content/
│   │   ├── drafts/         # Pending content
│   │   └── published/      # Posted content archive
│   └── tracked-accounts.json
├── src/
│   ├── core/               # Shared utilities
│   ├── x/                  # X/Twitter integration
│   ├── discord/            # Discord integration
│   ├── analytics/          # Analytics engine
│   └── dashboard/          # Web UI
└── config/
    └── settings.json       # Configuration
```
**Acceptance Criteria:** All directories created, README in each explaining purpose.
**Status:** ✅ Complete - All directories created with READMEs (commit c69e6f2)

### 1.2 Define Data Schemas ✅
- Create JSON schema for posts: `{ id, content, media, platform, status, scheduled_time, posted_time, metrics }`
- Create JSON schema for tracked accounts: `{ handle, platform, category, added_at, last_checked, notes }`
- Create JSON schema for daily analytics: `{ date, followers, impressions, engagement_rate, top_posts[] }`
**Acceptance Criteria:** Schema files with TypeScript types or JSON Schema definitions.
**Status:** ✅ Complete - Full TypeScript types in `src/core/types.ts` (commit 654e3ab)

### 1.3 Implement Storage Layer ✅
- Create `src/core/storage.ts` with CRUD operations for JSON files
- Add file locking to prevent race conditions
- Implement backup mechanism (daily snapshots)
**Acceptance Criteria:** Can read/write/update all data types, tests pass.
**Status:** ✅ Complete - Full CRUD with proper-lockfile, backup system, all tests pass (commit c9fc817)

### 1.4 Create Configuration System ✅
- `config/settings.json` for: posting times, rate limits, notification preferences
- Environment variables for secrets (cookies, tokens)
- Validation on load
**Acceptance Criteria:** Config loads with defaults, errors on missing required values.
**Status:** ✅ Complete - Zod validation, env vars, defaults merging, all tests pass (commit 12366dd)

### 1.5 Build Notification System ✅
- Telegram notification utility (ping Ali)
- Message formatting for different notification types (approval request, alert, digest)
- Inline buttons for quick approve/reject
**Acceptance Criteria:** Can send formatted messages to Ali's Telegram, buttons work.
**Status:** ✅ Complete - Full notification system with all message types (commit 5deb789)

---

## Phase 2: X/Twitter Integration

Connect to X using the existing `bird` skill.

### 2.1 Wrap Bird Skill for Social Growth
- Create `src/x/client.ts` that calls bird skill operations
- Operations needed: post, like, reply, search, get_mentions, get_user_tweets
- Add rate limit tracking and backoff
**Acceptance Criteria:** All bird operations accessible via typed functions.

### 2.2 Implement Posting Function
- Single tweet posting with optional media
- Thread posting (multiple tweets in sequence)
- Scheduled posting (store draft, execute at time)
- **MUST** require approval flag before executing
**Acceptance Criteria:** Can post tweet/thread after approval, media works.

### 2.3 Implement Mention Monitoring
- Poll for mentions at configurable interval (default: 5 min)
- Store seen mentions to avoid duplicates
- Classify mentions: praise / support_question / criticism / other
**Acceptance Criteria:** Detects new mentions, classifies with >80% accuracy.

### 2.4 Implement Auto-Like for Mentions
- When mention detected → auto-like immediately
- Log all auto-likes with timestamp
- Respect rate limits (max 100 likes/hour)
**Acceptance Criteria:** Mentions auto-liked within 60 seconds of detection.

### 2.5 Implement Account Monitoring
- Track specified accounts (competitors, VCs, KOLs, whales)
- Fetch latest tweets at interval
- Detect significant activity (high engagement posts, follows)
- Notify Ali of noteworthy items
**Acceptance Criteria:** Can add/remove tracked accounts, notifications work.

---

## Phase 3: Content Queue & Approval Workflow

Build the draft → review → approve → post pipeline.

### 3.1 Create Draft Management
- Draft creation: `createDraft({ content, media, platform, scheduled_time })`
- Draft states: `draft | pending_review | approved | scheduled | posted | rejected`
- Draft editing and deletion
**Acceptance Criteria:** CRUD for drafts, state transitions work.

### 3.2 Build Approval Request Flow
- When draft ready for review → ping Ali via Telegram
- Include: preview of content, scheduled time, platform
- Inline buttons: ✅ Approve | ✏️ Edit | ❌ Reject
**Acceptance Criteria:** Ali receives formatted preview, can approve/reject via button.

### 3.3 Implement Edit Flow
- When Ali clicks Edit → prompt for changes
- Apply changes to draft
- Re-send for approval
**Acceptance Criteria:** Edits applied, updated preview sent.

### 3.4 Build Scheduling Engine
- Cron-based scheduler that checks for approved content
- Execute post at scheduled_time (±1 minute tolerance)
- Post-execution: update status, log, notify Ali of success
**Acceptance Criteria:** Approved posts go out on schedule, confirmation sent.

### 3.5 Implement Content Suggestions
- Suggest optimal posting times based on analytics (Phase 5 data)
- Suggest hashtags based on content
- Generate thread expansion from bullet points
**Acceptance Criteria:** Suggestions provided, acceptance rate tracked.

---

## Phase 4: Engagement Automation

Automated engagement within the allowed boundaries.

### 4.1 Build Pre-Post Warmup
- 15-30 min before scheduled post: engage with followers' content
- Like 5-10 tweets from followers
- Engage with relevant trending content
**Acceptance Criteria:** Warmup executes before posts, logged.

### 4.2 Implement Reply Suggestions (X)
- When mention needs response → generate suggested reply
- Send suggestion to Ali for approval (NOT auto-post)
- Track approved vs rejected suggestions for quality improvement
**Acceptance Criteria:** Suggestions generated, Ali approves before any reply.

### 4.3 Build Engagement Tracking
- Track engagement on our posts: likes, RTs, quotes, replies
- Fetch metrics at intervals: 30min, 1h, 4h, 24h, 7d after posting
- Store in post metadata
**Acceptance Criteria:** Engagement metrics captured at all intervals.

### 4.4 Implement Early Engagement Alert
- If post gets high engagement in first 30 min → notify Ali
- If post underperforms → suggest engagement actions
**Acceptance Criteria:** Alerts sent for both high and low performance.

### 4.5 Build Engagement Leaderboard
- Track most engaging followers
- Identify potential collaborators/supporters
- Suggest accounts to prioritize engagement with
**Acceptance Criteria:** Leaderboard generated, top 20 shown.

---

## Phase 5: Analytics Dashboard

Web UI for metrics and insights.

### 5.1 Create Analytics Data Collector
- Daily job: fetch all metrics from X
- Calculate engagement rate, impressions, follower delta
- Store in `data/analytics/daily/YYYY-MM-DD.json`
**Acceptance Criteria:** Daily data collected, stored correctly.

### 5.2 Build Post Performance Tracker
- Per-post metrics: impressions, engagement, link clicks
- Compare to average performance
- Identify top/bottom performers
**Acceptance Criteria:** All posts tracked, comparisons available.

### 5.3 Create Optimal Time Calculator
- Analyze historical data: post time vs engagement
- Generate heatmap of best posting times
- Update recommendations weekly
**Acceptance Criteria:** Heatmap generated, recommendations accurate.

### 5.4 Build Web Dashboard — Backend
- Express/Fastify API server
- Endpoints: `/metrics`, `/posts`, `/accounts`, `/suggestions`
- WebSocket for real-time updates
**Acceptance Criteria:** API serves data, WebSocket pushes updates.

### 5.5 Build Web Dashboard — Frontend
- Clean, minimal design (dark mode default)
- Real-time follower count, engagement rate
- Post performance table with sorting
- Posting time heatmap
- Mobile responsive
**Acceptance Criteria:** Dashboard loads, data displays, mobile works.

### 5.6 Implement Telegram Digest
- Daily summary at configured time (default: 9am)
- Include: follower delta, top post, engagement rate, action items
- Configurable digest time
**Acceptance Criteria:** Digest sent daily, formatting clear.

### 5.7 Add Competitor Comparison View
- Show tracked competitors' engagement rates
- Follower growth comparison chart
- Content strategy insights
**Acceptance Criteria:** Comparison data available, charts render.

---

## Phase 6: Discord Integration

Community engagement and announcements.

### 6.1 Set Up Discord Bot
- Create bot application, get token
- Configure permissions: send messages, add reactions, read history
- Connect to target server(s)
**Acceptance Criteria:** Bot online, can send test message.

### 6.2 Implement Mention Auto-Reply
- Detect bot mentions in configured channels
- Generate degen-style response
- Auto-reply immediately (Discord allows auto-reply per spec)
**Acceptance Criteria:** Mentions get witty auto-responses.

### 6.3 Build Announcement Posting
- Function to post announcements to configured channels
- Support embeds for rich formatting
- Cross-post to multiple channels if needed
**Acceptance Criteria:** Announcements post with proper formatting.

### 6.4 Implement Auto-Reactions
- React to messages in engagement channels
- Configurable reaction rules (keywords → emoji)
- Rate limited to avoid spam
**Acceptance Criteria:** Reactions added based on rules.

### 6.5 Add Discord Analytics
- Track message counts, active users
- Monitor engagement on announcements
- Feed data to main analytics dashboard
**Acceptance Criteria:** Discord metrics in dashboard.

---

## Dependency Graph

```
Phase 1 ──┬──→ Phase 2 ──→ Phase 4
          │
          ├──→ Phase 3 ──→ (depends on Phase 2)
          │
          ├──→ Phase 5 ──→ (depends on Phase 2, 4)
          │
          └──→ Phase 6 (parallel, no dependencies)
```

## Priority Order

1. **Phase 1** — Must complete first (foundation)
2. **Phase 2** — Core X integration
3. **Phase 3** — Content pipeline (enables actual posting)
4. **Phase 4** — Engagement automation
5. **Phase 5** — Analytics (can start after Phase 2)
6. **Phase 6** — Discord (can run parallel)

---

## Success Metrics

| Metric | Target (30 days) | Target (90 days) |
|--------|------------------|------------------|
| Engagement Rate | 3% | 5% |
| Impressions/day | 10K | 50K |
| Follower growth | +500 | +2,000 |
| Post consistency | 3/day | 5/day |
| Response time (mentions) | <1 hour | <30 min |

---

*Last updated: 2025-07-17*
