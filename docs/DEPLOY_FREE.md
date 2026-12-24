# Deploying Reel Factory AI for ₹0 (Free Hosting Guide)

## Option A — One-Tap Full-Stack Deploy on Render Free Tier (Recommended — Real FFmpeg + espeak-ng)
The included [`Dockerfile`](../Dockerfile) builds the React frontend (`dist/`) **and** runs the Express backend (`server/index.mjs`) with **`ffmpeg`**, **`espeak-ng`**, and **`fonts-dejavu-core`** in one Free Web Service.

> **Important**: Select **Runtime = `Docker`** (not `Node`), because Render's native Node runtime does not include FFmpeg or eSpeak NG.

### Exact Render Settings
- **For `manishgamer021/instagram-ai-reel-factory`:**
  - Branch: `feat/reel-factory-v1`
  - Root Directory: `reel-factory-web`
  - Dockerfile Path: `Dockerfile`
  - Health Check Path: `/health`
  - Instance Type: `Free` (`$0/month` · 512 MB RAM · 0.1 CPU)
- **For `manishgamer021/reel-factory-ai`:**
  - Branch: `main`
  - Root Directory: *(leave blank)*
  - Dockerfile Path: `Dockerfile`
  - Health Check Path: `/health`
  - Instance Type: `Free` (`$0/month` · 512 MB RAM · 0.1 CPU)
- **Or use Blueprint:** On Render → **New → Blueprint** → pick your repository (`render.yaml` pre-fills every setting automatically!).

### Environment Variables (All Optional for ₹0 Local Mode)
- `PORT=3001` *(optional — Render injects `PORT` automatically)*
- `PUBLIC_BASE_URL=https://<your-service>.onrender.com` *(needed only for Meta Graph API publishing)*
- `GEMINI_API_KEY` / `GEMINI_MODEL=gemini-2.0-flash` *(optional — Google AI Studio free tier)*
- `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` *(optional — durable persistence across Render free-tier restarts using `reel_factory_state` in `supabase/schema.sql`)*
- `META_APP_ID` / `META_APP_SECRET` / `META_REDIRECT_URI` / `META_GRAPH_VERSION=v21.0` *(optional — official Instagram Graph API OAuth)*

### 512 MB Free-Tier Tips
- Use **`720×1280` (Fast Android Lite)** for reliable, quick FFmpeg renders on 512 MB RAM / 0.1 vCPU.
- Only one FFmpeg render runs at a time (`HTTP 429` lock protects against OOM crashes).
- Free instances sleep after 15 min idle and wipe local disk (`media/` and `server/data/db.json`) on restart. Download MP4s right away and use **Settings → Export JSON Backup** or configure free **Supabase** persistence above.

## Option B — Fastest Static Web App (Vercel / Cloudflare Pages / GitHub Pages)
Ideal if you only need **browser Canvas 9:16 video export + Web Speech voiceover + localStorage + manual Instagram upload**.

1. Go to **Vercel** (`vercel.com`) or **Cloudflare Pages** (`pages.cloudflare.com`) → **Sign in with GitHub**.
2. Import your repository (set Root Directory to `reel-factory-web` if importing `instagram-ai-reel-factory`).
3. Framework Preset: `Vite` · Build Command: `npm run build` · Output Directory: `dist`.
4. Click **Deploy** — open the HTTPS URL in Chrome on Android → **⋮ → Add to Home screen**.

## Option C — Optional Supabase Free Tier Database
1. Create a free project at `supabase.com`.
2. Open **SQL Editor** → paste `supabase/schema.sql` → click **Run**.
3. Copy **Project URL** (`SUPABASE_URL`) and **`service_role` key** (`SUPABASE_SERVICE_ROLE_KEY` — backend server ONLY, never frontend!) into Render Environment Variables.
4. Notice the `approval_required_before_publish` PostgreSQL constraint enforces human approval at the database layer too.

## Option D — Self-Hosted n8n Automation (Optional)
1. Run n8n locally (`npx n8n`) or on a free self-hosted server.
2. Import `automation/n8n-reel-factory-workflow.json`.
3. Set `REEL_FACTORY_URL` to your running backend URL.
4. Every morning at 8 AM IST it generates fresh drafts straight into your **Approval Center** (never auto-publishing).
