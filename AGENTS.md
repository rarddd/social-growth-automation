# Social Growth Automation — AGENTS.md

## Project Overview
Automated social media growth system for X (Twitter) and Discord.
- Content scheduling with approval workflow
- Engagement automation (likes, mentions, tracking)
- Analytics dashboard
- Algorithm-optimized posting

## Tech Stack
- Node.js (backend)
- React/Vite (dashboard)
- SQLite (storage)
- WebSocket (real-time updates)

## Build Commands
```bash
npm install           # Install deps
npm run build         # Build all
npm run dev           # Dev server
```

## Test Commands
```bash
npm test              # Run tests
npm run lint          # Lint check
```

## Key Files
- `src/` — Source code
- `specs/` — Requirements specs
- `data/` — Runtime data (gitignored)
- `IMPLEMENTATION_PLAN.md` — Current task list

## Critical Rules
1. NEVER auto-post without approval
2. NEVER auto-reply on X
3. All posts go through approval queue
4. Respect rate limits
