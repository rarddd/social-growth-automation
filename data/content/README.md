# Content Directory

Content pipeline storage.

## drafts/
Content awaiting review or approval:
- Status: draft | pending_review | approved | scheduled | rejected
- Each draft is a JSON file with content, media refs, scheduling info

File naming: `<draft_id>.json`

## published/
Archive of successfully posted content:
- Original content
- Actual post time
- Platform-specific IDs
- Link to analytics data

File naming: `<post_id>.json`
