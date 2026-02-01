# Engagement Automation Spec

## Auto-Engagement Rules

### X/Twitter

#### Allowed Automation
- ✅ Auto-like mentions
- ✅ Track and notify about mentions
- ✅ Monitor competitor/KOL/VC accounts
- ✅ Suggest replies (for approval)

#### NOT Allowed
- ❌ Auto-reply on X (explicitly forbidden by Ali)
- ❌ Auto-follow/unfollow
- ❌ Auto-DM

### Discord
- ✅ Auto-reply to mentions (degen style)
- ✅ Auto-react to messages
- ✅ Post announcements
- ✅ Engagement prompts

## Account Tracking

### Categories
1. **Competitors** — Other agentic finance / vault protocols
2. **VCs** — Crypto/DeFi investors
3. **KOLs** — Key opinion leaders, influencers
4. **Whales** — Large token holders, active traders

### Tracked Data
- New posts/tweets
- Engagement metrics
- Follower changes
- Content themes

### Storage
```
data/tracked-accounts.json
{
  "competitors": [
    { "handle": "@...", "platform": "x", "notes": "..." }
  ],
  "vcs": [...],
  "kols": [...],
  "whales": [...]
}
```

### Adding Accounts
- Manual: Ali adds via command
- Programmatic: System suggests based on interactions

## Mention Handling

### X Mentions
1. Detect mention
2. Auto-like immediately
3. Classify: support question | praise | criticism | other
4. If needs response → suggest reply → ping Ali
5. Ali approves → post reply

### Discord Mentions
1. Detect mention
2. Auto-respond with degen energy
3. Log for review

## Engagement Scheduling

### Pre-Post Warmup
- 15-30 min before scheduled post
- Engage with followers' content
- Reply to relevant tweets
- Build activity signal

### Post-Post Engagement
- Reply to all comments within 1 hour
- Like all positive responses
- Track engagement metrics
