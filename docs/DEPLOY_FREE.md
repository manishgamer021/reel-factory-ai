# Deploying Reel Factory AI for ₹0 (Free Hosting Guide)

## Option A — Fastest Static Web App (GitHub Pages / Cloudflare Pages / Vercel)
Ideal if you want to run everything from Android with **browser Canvas 9:16 video export + Web Speech voiceover + localStorage + manual Instagram upload**.

1. Push this repository to GitHub (`main` branch).
2. Go to **Vercel** (`vercel.com`) or **Cloudflare Pages** (`pages.cloudflare.com`) → **Sign in with GitHub**.
3. Import `instagram-ai-reel-factory`.
4. Build settings:
   - Framework Preset: `Vite`
   - Build Command: `npm run build`
   - Output Directory: `dist`
5. Click **Deploy** — you'll get a free HTTPS URL usable on Android Chrome immediately!

## Option B — Full-Stack with Server FFmpeg 1080×1920 + espeak-ng + Backend Approval Gate
Use this when you want real **FFmpeg MP4 rendering**, **espeak-ng WAV voiceover**, and the **backend Meta Graph API publishing server**.

### Render Free Tier (or Railway / Fly / Home PC / Termux)
1. Deploy this repo as a **Web Service** on Render (`render.com`).
2. Build Command: `npm install && npm run build`
3. Start Command: `npm start`
4. Add environment variables from `.env.example` (only add keys you actually own):
   - `PORT=3001`
   - `GEMINI_API_KEY` (optional — free tier from Google AI Studio)
   - `SUPABASE_URL` / `SUPABASE_ANON_KEY` (optional — free tier database)
   - `META_APP_ID` / `META_APP_SECRET` / `META_REDIRECT_URI` (optional — official Instagram publishing)
5. Note on FFmpeg on free PaaS: Render's native Linux runtime can install `ffmpeg` via `Dockerfile` (`FROM node:22-slim` + `apt-get install -y ffmpeg espeak-ng fonts-dejavu-core`).

## Option C — Optional Supabase Free Tier Database
1. Create a free project at `supabase.com`.
2. Open **SQL Editor** → paste `supabase/schema.sql` → click **Run**.
3. Notice the `approval_required_before_publish` PostgreSQL constraint — even the database itself refuses to mark a Reel as queued or published without human approval metadata!

## Option D — Self-Hosted n8n Automation (Optional)
1. Run n8n locally (`npx n8n`) or on a free self-hosted server.
2. Import `automation/n8n-reel-factory-workflow.json`.
3. Set `REEL_FACTORY_URL` to your running backend URL.
4. Every morning at 8 AM IST it generates fresh drafts straight into your **Approval Center** (never auto-publishing).
