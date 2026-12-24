/**
 * Official Meta Instagram Graph API Client (OAuth 2.0 — No Passwords Ever)
 * Stays safely disabled until META_APP_ID, META_APP_SECRET, and META_REDIRECT_URI are configured.
 */

export function getMetaConfig() {
  const appId = process.env.META_APP_ID || '';
  const appSecret = process.env.META_APP_SECRET || '';
  const redirectUri = process.env.META_REDIRECT_URI || '';
  const version = process.env.META_GRAPH_VERSION || 'v21.0';
  return {
    configured: Boolean(appId && appSecret && redirectUri),
    appId,
    redirectUri,
    version,
  };
}

export function buildOAuthUrl(stateToken) {
  const cfg = getMetaConfig();
  if (!cfg.configured) {
    throw new Error('Meta API credentials are missing. Follow docs/META_INSTAGRAM_SETUP.md to configure OAuth.');
  }
  const scopes = [
    'instagram_basic',
    'instagram_content_publish',
    'pages_show_list',
    'pages_read_engagement',
    'instagram_manage_insights',
  ].join(',');
  const params = new URLSearchParams({
    client_id: cfg.appId,
    redirect_uri: cfg.redirectUri,
    scope: scopes,
    response_type: 'code',
    state: stateToken,
  });
  return `https://www.facebook.com/${cfg.version}/dialog/oauth?${params.toString()}`;
}

export async function exchangeCodeForToken(code) {
  const cfg = getMetaConfig();
  if (!cfg.configured) throw new Error('Meta API credentials are not configured.');

  const shortUrl = `https://graph.facebook.com/${cfg.version}/oauth/access_token?` + new URLSearchParams({
    client_id: cfg.appId,
    redirect_uri: cfg.redirectUri,
    client_secret: process.env.META_APP_SECRET || '',
    code,
  });
  const shortRes = await fetch(shortUrl);
  const shortData = await shortRes.json();
  if (!shortRes.ok || !shortData.access_token) {
    throw new Error(shortData?.error?.message || 'OAuth token exchange failed.');
  }

  // Upgrade to long-lived token (60 days)
  const longUrl = `https://graph.facebook.com/${cfg.version}/oauth/access_token?` + new URLSearchParams({
    grant_type: 'fb_exchange_token',
    client_id: cfg.appId,
    client_secret: process.env.META_APP_SECRET || '',
    fb_exchange_token: shortData.access_token,
  });
  const longRes = await fetch(longUrl);
  const longData = await longRes.json();
  if (!longRes.ok || !longData.access_token) {
    return { accessToken: shortData.access_token, expiresIn: shortData.expires_in || 3600 };
  }
  return { accessToken: longData.access_token, expiresIn: longData.expires_in || 5184000 };
}

/**
 * Publishes an EXPLICITLY APPROVED Reel to an Instagram Professional Account
 * via Meta's official two-step media container flow.
 */
export async function publishReelContainer({ igUserId, accessToken, publicVideoUrl, caption }) {
  const cfg = getMetaConfig();
  if (!igUserId || !accessToken) {
    throw new Error('Instagram Business Account ID or OAuth token missing.');
  }
  if (!publicVideoUrl || !publicVideoUrl.startsWith('https://')) {
    throw new Error('Meta Graph API requires a publicly reachable HTTPS video URL. Use Manual Android Publishing if running locally.');
  }

  // Step 1: Create REELS container
  const createRes = await fetch(`https://graph.facebook.com/${cfg.version}/${encodeURIComponent(igUserId)}/media`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      media_type: 'REELS',
      video_url: publicVideoUrl,
      caption,
      share_to_feed: true,
      access_token: accessToken,
    }),
  });
  const createData = await createRes.json();
  if (!createRes.ok || !createData.id) {
    throw new Error(createData?.error?.message || 'Failed to create Instagram media container.');
  }
  const containerId = createData.id;

  // Step 2: Poll processing status (up to 60s)
  let ready = false;
  for (let i = 0; i < 12; i++) {
    await new Promise((r) => setTimeout(r, 5000));
    const statusRes = await fetch(
      `https://graph.facebook.com/${cfg.version}/${encodeURIComponent(containerId)}?fields=status_code,status&access_token=${encodeURIComponent(accessToken)}`
    );
    const statusData = await statusRes.json();
    if (statusData.status_code === 'FINISHED') {
      ready = true;
      break;
    }
    if (statusData.status_code === 'ERROR' || statusData.status_code === 'EXPIRED') {
      throw new Error(`Meta container processing failed: ${statusData.status || statusData.status_code}`);
    }
  }
  if (!ready) {
    return { containerId, status: 'container_processing', mediaId: null };
  }

  // Step 3: Publish container
  const pubRes = await fetch(`https://graph.facebook.com/${cfg.version}/${encodeURIComponent(igUserId)}/media_publish`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      creation_id: containerId,
      access_token: accessToken,
    }),
  });
  const pubData = await pubRes.json();
  if (!pubRes.ok || !pubData.id) {
    throw new Error(pubData?.error?.message || 'Failed to publish Instagram container.');
  }
  return { containerId, mediaId: pubData.id, status: 'published' };
}
