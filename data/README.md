# Data Directory

All persistent data for the Social Growth system.

## Structure

- `analytics/` — Performance metrics and tracking data
  - `daily/` — Daily aggregate stats (YYYY-MM-DD.json)
  - `posts/` — Per-post metrics (<post_id>.json)
  - `accounts/` — Tracked account data (<handle>.json)
- `content/` — Content management
  - `drafts/` — Pending content awaiting approval
  - `published/` — Archive of posted content
- `tracked-accounts.json` — List of accounts to monitor

## Backup

Daily snapshots stored in `backups/YYYY-MM-DD/`
