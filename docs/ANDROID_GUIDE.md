# Operating Reel Factory AI on Android (Beginner Guide — ₹0)

You can manage all of your faceless Instagram pages directly from your Android phone without installing heavy desktop software.

## 1. Install as an App on Your Android Home Screen
1. Open the deployed **REEL FACTORY AI** URL in **Google Chrome** on Android.
2. Tap the **⋮ (three dots)** menu in the top-right corner.
3. Tap **Add to Home screen** → **Install** (or **Add**).
4. Open **Reel Factory** from your home screen — it launches full-screen like a native app.

## 2. Your Daily 5-Minute Workflow
1. **Pick an Account** using the top pill switcher (e.g., *Luxury Lifestyle*, *Motivation*, *AI and Technology*).
2. **Research → Ideas**: Tap **Research** to browse fresh niche topics, or **Ideas** to generate non-repetitive hooks.
3. **Script Studio**: Edit the hook, scene breakdown, fact-checks, CTA, caption, and hashtags. Check the Quality Score (aim for 80+).
4. **Voiceover Studio**: Preview the narration free using your Android voice engine, or generate a real `.wav` voiceover when connected to the backend server.
5. **Video Production**: Choose a 9:16 template and tap **Render Video** to export a vertical **1080×1920** video + thumbnail + `.srt` captions.
6. **Approval Center (Mandatory)**:
   - Review the video preview, account, script, caption, hashtags, and date.
   - Tap **APPROVE** to unlock publishing, **EDIT** to tweak, **REGENERATE** for a fresh angle, **SAVE AS DRAFT**, or **REJECT**.
   - Nothing can ever publish unless you explicitly tap **APPROVE**.
7. **Publishing Queue**:
   - **Manual Mode (Works Immediately, ₹0)**: Tap **Copy Caption + Hashtags**, download the vertical video, open Instagram → **+** → **Reel**, select the video, paste caption, and post!
   - **Auto Mode (Optional, Official Meta API)**: Once you complete `META_INSTAGRAM_SETUP.md`, approved Reels can publish through the official Instagram Graph API.
8. **Analytics**: Log real Views, Reach, Likes, Comments, Shares, Saves, and Watch Time from your Instagram app (or sync automatically via Meta API) to get real weekly reports and topic recommendations.

## 3. Free AI Upgrade (Optional)
Out of the box, the built-in **Local Free Engine** works with **no API key**.
To upgrade to **Google Gemini Free Tier** (₹0):
1. Visit Google AI Studio (`aistudio.google.com`) on Chrome.
2. Sign in with Google → **Get API key** → **Create API key**.
3. Copy the key and set `GEMINI_API_KEY` on your free backend host (Render/local `.env`) — never paste secret keys into public repositories.
