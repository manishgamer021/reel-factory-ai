# REEL FACTORY AI

A **zero-budget (₹0)**, mobile-first AI Instagram Reel studio designed to manage multiple faceless Instagram pages directly from your **Android phone**.

> **Safety First**: Every single Reel requires your explicit human approval before it can enter the Publishing Queue or publish via the official Meta Instagram Graph API. Unapproved publish attempts are blocked with **HTTP 403** on the backend and locked by a PostgreSQL constraint in `supabase/schema.sql`.

## Features Built

- **12 Mobile-First Pages** (Installable Android PWA): Dashboard, Instagram Accounts, AI Content Research, Idea Generator, Script Studio, Voiceover Studio, Video Production, Content Calendar, Approval Center, Publishing Queue, Analytics, and Settings.
- **5 Pre-Seeded Faceless Pages** (+ add unlimited pages): Luxury Lifestyle, Motivation, AI and Technology, Business and Finance, Facts and Knowledge — each with isolated branding, tone, schedule, history, and analytics.
- **Zero-Budget AI Engine**: Optional Google Gemini Free Tier (`GEMINI_API_KEY`) with automatic non-repetitive **Local Free Engine** fallback (works with no API keys!).
- **Real Voiceover Studio**: Free in-browser Web Speech preview + real server-side `espeak-ng` `.wav` synthesis.
- **Real Video Production**: Server-side **FFmpeg 1080×1920 9:16 MP4** rendering with burnt-in wrapped captions, brand watermark, progress bar, mixed voiceover + copyright-free ambient bed, JPEG thumbnail extraction, and `.srt` export — plus a browser Canvas 9:16 exporter fallback.
- **Mandatory Human Approval Center**: Full preview + Approve, Reject, Edit, Regenerate, Save as Draft + immutable audit trail.
- **Official Meta Instagram Graph API**: OAuth 2.0 flow (never asks for passwords), container creation & polling, safely disabled until credentials are set. Manual Android upload kit works immediately.
- **Honest Analytics**: Tracks Views, Reach, Likes, Comments, Shares, Saves, Watch Time, Follower Growth, and Engagement Rate. Seeded preview metrics are explicitly flagged `SAMPLE` and can be cleared with one tap to track 100% real insights.
- **Self-Hosted Automation**: Ready-to-import `automation/n8n-reel-factory-workflow.json`.

## Quick Start

```bash
npm install
# Option 1: Full stack (React UI + FFmpeg + espeak-ng + Approval Gate API)
npm run dev:full

# Option 2: Production single server
npm run build
npm start
```

Open `http://localhost:3001` (or `http://localhost:5173` in dev mode).

## Guides

- [Android Beginner Guide](docs/ANDROID_GUIDE.md)
- [₹0 Free Hosting Deployment](docs/DEPLOY_FREE.md)
- [Official Meta Instagram Graph API Setup](docs/META_INSTAGRAM_SETUP.md)
- [Supabase Free Tier SQL Schema](supabase/schema.sql)
- [Self-Hosted n8n Workflow](automation/n8n-reel-factory-workflow.json)
