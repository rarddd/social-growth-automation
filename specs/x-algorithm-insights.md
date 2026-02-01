# X Algorithm Insights — Engagement Optimization

*Extracted from twitter/the-algorithm repo (2026-02-01)*

## How X Ranks Content

### The Pipeline
1. **Candidate Sourcing** — Narrows 1B tweets → few thousand
2. **Feature Hydration** — ~6000 features for ranking
3. **Light Ranker** — Fast filter (logistic regression)
4. **Heavy Ranker** — Neural network scoring
5. **Filters/Heuristics** — Diversity, dedup, visibility
6. **Mixing** — Ads, WTF modules, prompts

### Key Ranking Signals (Priority Order)

| Signal | Weight | Notes |
|--------|--------|-------|
| **Engagement** | HIGHEST | Likes, RTs, replies, quotes |
| **Recency** | HIGH | Newer tweets ranked higher |
| **Author Reputation** (tweepcred) | HIGH | PageRank for users |
| **User-User Relationship** (real-graph) | HIGH | How likely you'll engage |
| **Content Quality** | MEDIUM | Text scorer (entropy, readability, offensiveness) |
| **SimClusters** | MEDIUM | Community embeddings, content similarity |

### Engagement Types (Most to Least Valuable)

1. **Quote Tweet** — Highest signal (creates new content)
2. **Reply** — Strong engagement signal
3. **Retweet** — Amplification signal
4. **Like** — Basic engagement
5. **Bookmark** — Private, less visible to algo
6. **Click** — Passive engagement
7. **Video Watch** — Time-based engagement

### Negative Signals

- **Don't like** clicks → strong negative
- **Report** → very negative
- **Unfollow** → negative for author
- **Mute/Block** → negative for author

## Optimization Strategies

### Content Creation

1. **Encourage replies and quotes** — Ask questions, make controversial takes
2. **Threads > single tweets** — More content, more engagement surface
3. **Use media** — Images/video get more attention
4. **Avoid offensive/spam signals** — Text quality matters
5. **Build reputation** — Consistent engagement builds tweepcred

### Posting Strategy

1. **Post when audience is active** — Track best times from analytics
2. **Reply quickly to replies** — Keeps conversation going
3. **Quote tweet relevant content** — Builds relationships
4. **Engage before/after posting** — Warm up the algo

### Account Health

1. **Avoid spam patterns** — Rapid follows/unfollows hurt
2. **Build genuine engagement** — Real conversations > bot interactions
3. **Consistency** — Regular posting builds authority
4. **Cross-pollination** — Engagement from multiple clusters helps

## For You vs Following Feed

- **Following** — Reverse chronological from followed accounts
- **For You** — 50% in-network, 50% out-of-network recommendations
- Out-of-network discovery is key for growth

## Practical Rules for Omo/Ali

1. **Engagement rate is king** — Matches Ali's priority
2. **First 30 minutes matter** — Early engagement signals boost reach
3. **Replies drive algorithm** — Encourage discussion
4. **Quote tweets build network** — More valuable than RTs
5. **Video watch time** — Short, punchy videos work best
