# Official Meta Instagram Graph API Setup (No Passwords Ever)

Reel Factory AI **never asks for your Instagram password**. Automated publishing uses the official Meta Instagram Graph API with OAuth 2.0 and stays **disabled** until you complete this setup.

> **Important Free Alternative**: Even without Meta API setup, **Manual Android Publishing** in the Publishing Queue works immediately at ₹0 (download video → copy caption & hashtags → post in Instagram app in 20 seconds).

## Requirements (All Free)
1. An **Instagram Professional Account** (Business or Creator — free to switch in Instagram Settings → Account type and tools).
2. A **Facebook Page** linked to that Instagram account (free).
3. A **Meta Developer Account** at `developers.facebook.com` (free).

## Step-by-Step Setup (Can Be Done on Android Chrome Desktop Mode)
1. Go to `developers.facebook.com` → **My Apps** → **Create App**.
2. Choose **Other** → **Business** → name it `Reel Factory AI`.
3. Add the **Instagram** / **Facebook Login for Business** product.
4. Under **Valid OAuth Redirect URIs**, add your backend callback URL:
   ```
   https://YOUR-DOMAIN/api/instagram/callback
   ```
5. Request / enable these permissions for your own account (Development Mode works immediately for your test/admin accounts without App Review!):
   - `instagram_basic`
   - `instagram_content_publish`
   - `pages_show_list`
   - `pages_read_engagement`
   - `instagram_manage_insights` (for real automatic analytics)
6. Copy **App ID** and **App Secret** into your backend `.env` file:
   ```env
   META_APP_ID=your_app_id
   META_APP_SECRET=your_app_secret
   META_REDIRECT_URI=https://YOUR-DOMAIN/api/instagram/callback
   ```
7. Open **Reel Factory AI → Settings → Meta Instagram API** and tap **Connect via Official OAuth**.
8. Meta redirects you back with an authorization code; the backend exchanges it for a long-lived token (never exposed to the frontend).

## Publishing Rules & Video Hosting Note
- Meta's Graph API requires Reels to be served from a **public HTTPS URL** (`video_url`) when creating a media container.
- On a free setup, you can upload your rendered MP4 to your deployed backend `/media/<file>.mp4` or Supabase Storage Free Tier public bucket, and the backend submits that URL to Meta's `/{ig-user-id}/media` endpoint.
- Every publish request passes through the **Backend Approval Gate**: unapproved Reels are rejected with HTTP `403`.
