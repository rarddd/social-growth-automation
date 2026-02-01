# Analytics Dashboard Spec

## Priority Metrics (Ali's Order)

1. **Engagement Rate** — (likes + replies + RTs + quotes) / impressions
2. **Impressions** — Total views
3. **Followers** — Account growth
4. **Link Clicks** — Traffic to Omo

## Dashboard Features

### Real-time Stats
- Current follower count
- Today's engagement rate
- Trending posts
- Mention volume

### Historical Tracking
- Daily/weekly/monthly trends
- Post performance comparison
- Best performing content types
- Optimal posting times (heatmap)

### Competitor Comparison
- Relative engagement rates
- Follower growth comparison
- Content strategy analysis

## UI Requirements

### Web Dashboard
- Clean, minimal design
- Real-time updates (WebSocket)
- Mobile responsive
- Dark mode

### Telegram Digest
- Daily summary at configured time
- Top performing posts
- New followers/unfollows
- Action items

## Data Storage

```
data/analytics/
├── daily/
│   └── YYYY-MM-DD.json
├── posts/
│   └── <post_id>.json
└── accounts/
    └── <handle>.json
```

## Posting Time Optimization

### Data Collection
- Track post time vs engagement
- Account for timezone
- Identify patterns

### Recommendations
- Suggest optimal slots
- Avoid bad times
- A/B test different slots

## X Algorithm Alignment

Based on algo analysis:
- Track early engagement (first 30 min)
- Monitor quote tweets (highest value)
- Track reply depth (conversation quality)
- Video watch time if applicable
