import { useRef, useState } from 'react';
import {
  Clapperboard,
  Download,
  FileCode2,
  Loader2,
  ShieldCheck,
  Subtitles,
  Sparkles,
  Image as ImageIcon,
  Film,
  Search,
  Upload,
  X,
} from 'lucide-react';
import type { StockClip } from '../types';
import { useApp } from '../store/AppContext';
import { VIDEO_TEMPLATES } from '../data/seedData';
import { ReelPreview } from '../components/ReelPreview';
import { apiRenderVideo, apiSearchStock, apiUploadBackground } from '../lib/api';
import {
  generateFfmpegCliScript,
  generateThumbnailDataUrl,
  renderBrowserVideo,
} from '../lib/canvasRenderer';
import { buildSrt, downloadTextFile } from '../lib/format';

export function VideoProductionPage() {
  const {
    accounts,
    reels,
    activeAccountId,
    selectedReelId,
    setSelectedReelId,
    createOrUpdateReel,
    serverStatus,
    settings,
    setPage,
    notify,
  } = useApp();

  const filtered = activeAccountId === 'all' ? reels : reels.filter((r) => r.accountId === activeAccountId);
  const reel = filtered.find((r) => r.id === selectedReelId) || filtered[0] || null;
  const account = reel ? accounts.find((a) => a.id === reel.accountId) || accounts[0] : accounts[0];

  const previewRef = useRef<HTMLDivElement | null>(null);
  const [resolution, setResolution] = useState<'1080x1920' | '720x1280'>(
    settings.defaultResolution || '720x1280'
  );
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
  const [includeAmbient, setIncludeAmbient] = useState(true);
  const [useSavedVoiceover, setUseSavedVoiceover] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [renderStatusMsg, setRenderStatusMsg] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [browserVideoUrl, setBrowserVideoUrl] = useState<string | null>(null);

  // Stock B-Roll & Custom Background state
  const [useStockAuto, setUseStockAuto] = useState(true);
  const [stockQuery, setStockQuery] = useState('');
  const [searchingStock, setSearchingStock] = useState(false);
  const [stockClips, setStockClips] = useState<StockClip[]>([]);
  const [selectedClip, setSelectedClip] = useState<StockClip | null>(null);
  const [stockNote, setStockNote] = useState<string | null>(null);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadedBg, setUploadedBg] = useState<{ url: string; kind: 'video' | 'image'; name: string } | null>(null);

  const handleSearchStock = async () => {
    if (!reel || !account) return;
    setSearchingStock(true);
    setStockNote(null);
    try {
      const res = await apiSearchStock({
        q: stockQuery.trim(),
        niche: account.niche,
        title: reel.title,
        count: 6,
      });
      setStockClips(res.clips || []);
      if (!res.configured) {
        setStockNote(res.message || 'Add free PIXABAY_API_KEY or PEXELS_API_KEY on Render Environment to enable stock search.');
      } else if ((res.clips || []).length === 0) {
        setStockNote(`No clips found for "${res.query}". Try a simpler keyword like "city night" or "technology".`);
      } else {
        setStockNote(`Found ${res.clips.length} copyright-safe clips (${res.providers.join(' + ')}) for "${res.query}".`);
      }
    } catch (err) {
      setStockNote((err as Error).message || 'Could not search stock clips.');
    } finally {
      setSearchingStock(false);
    }
  };

  const handleUploadBg = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !reel) return;
    if (file.size > 15 * 1024 * 1024) {
      notify('Background file must be under 15 MB (free-tier safe).', 'error');
      return;
    }
    setUploadingBg(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiUploadBackground({
          base64Data: String(reader.result || ''),
          originalName: file.name,
          reelId: reel.id,
        });
        setUploadedBg({ url: res.backgroundUrl, kind: res.kind, name: file.name });
        setSelectedClip(null);
        notify(`Uploaded ${res.kind} background "${file.name}" — ready for render!`, 'success');
      } catch (err) {
        notify((err as Error).message || 'Background upload failed.', 'error');
      } finally {
        setUploadingBg(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFfmpegRender = async () => {
    if (!reel || !account) return;
    setRendering(true);
    setProgress(null);
    setRenderStatusMsg({
      tone: 'info',
      text: `Rendering ${resolution} MP4${selectedClip ? ` + "${selectedClip.title}" clip` : ''}${includeVoiceover ? ' + voiceover' : ''}... Please wait 20–60s (do not close this tab).`,
    });
    try {
      const res = await apiRenderVideo({
        reel,
        account,
        resolution,
        includeVoiceover,
        includeAmbientMusic: includeAmbient,
        useSavedVoiceover: useSavedVoiceover && Boolean(reel.voiceoverUrl),
        existingVoiceUrl: reel.voiceoverUrl || null,
        templateId: reel.templateId,
        voiceConfig: reel.voiceoverConfig,
        useStockBackground: useStockAuto && !uploadedBg && !selectedClip,
        stockClipUrl: !uploadedBg && selectedClip ? selectedClip.videoUrl : null,
        stockQuery: stockQuery.trim() || null,
        backgroundMediaUrl: uploadedBg?.url || null,
        backgroundKind: uploadedBg?.kind || null,
      });
      createOrUpdateReel({
        ...reel,
        videoUrl: res.videoUrl,
        thumbnailUrl: res.thumbnailUrl,
        voiceoverUrl: res.voiceoverUrl || reel.voiceoverUrl,
        srtContent: res.srtContent,
      });
      if (res.backgroundNote) {
        setStockNote(res.backgroundNote);
      } else if (res.backgroundUsed && res.backgroundUsed !== 'animated-gradient') {
        setStockNote(`Background used: ${res.backgroundUsed}`);
      }
      if (includeVoiceover && !res.hasVoiceover) {
        const msg = `Video rendered, but voiceover failed (${res.voiceError || 'TTS unavailable'}).`;
        setRenderStatusMsg({ tone: 'error', text: msg });
        notify(msg, 'warning');
      } else {
        const audioTag = res.hasVoiceover
          ? `${res.voiceEngine || 'voice'}${res.hasAmbientMusic ? ` + ${res.musicMood}` : ''}`
          : (res.hasAmbientMusic ? `${res.musicMood} only` : 'silent');
        const bgTag = res.backgroundUsed ? ` · BG: ${res.backgroundUsed}` : '';
        const msg = `Done! ${res.resolution} ${res.fps || 30}fps MP4 ready (${audioTag}${bgTag}, ${(res.sizeBytes / 1024).toFixed(0)} KB). Scroll up to play & download.`;
        setRenderStatusMsg({ tone: 'success', text: msg });
        notify(msg, res.backgroundNote ? 'warning' : 'success');
      }
      setTimeout(() => {
        previewRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 200);
    } catch (err) {
      const msg = (err as Error).message || 'FFmpeg render failed — switch resolution to 720×1280 and retry.';
      setRenderStatusMsg({ tone: 'error', text: msg });
      notify(msg, 'error');
    } finally {
      setRendering(false);
    }
  };

  const handleBrowserExport = async () => {
    if (!reel || !account) return;
    setRendering(true);
    setProgress(0);
    try {
      const out = await renderBrowserVideo(reel, account, resolution, (p) => setProgress(p));
      setBrowserVideoUrl(out.blobUrl);
      createOrUpdateReel({ ...reel, thumbnailUrl: out.thumbnailUrl });
      notify(`Exported visual-only silent WebM (${(out.sizeBytes / 1024).toFixed(0)} KB). Use "Render MP4 (FFmpeg)" for voice + sound.`, 'warning');
    } catch (err) {
      notify((err as Error).message, 'error');
    } finally {
      setRendering(false);
      setProgress(null);
    }
  };

  const handleDownloadThumb = () => {
    if (!reel || !account) return;
    const url = reel.thumbnailUrl || generateThumbnailDataUrl(reel, account);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${reel.id}-thumbnail.jpg`;
    a.click();
    notify('Thumbnail saved', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Clapperboard className="h-4.5 w-4.5 text-amber-400" />
            9:16 Studio Video Production (30 fps)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Moving HD stock B-roll (Pixabay/Pexels), photo Ken Burns zoom, or animated studio templates + Hindi/English voiceover.
          </p>
        </div>
        <select
          value={reel?.id || ''}
          onChange={(e) => {
            setSelectedReelId(e.target.value);
            setBrowserVideoUrl(null);
          }}
          className="studio-input rounded-xl px-3 py-2 text-xs font-semibold max-w-xs"
        >
          {filtered.map((r) => (
            <option key={r.id} value={r.id}>
              {accounts.find((a) => a.id === r.accountId)?.name} — {r.title}
            </option>
          ))}
        </select>
      </div>

      {!reel || !account ? (
        <div className="studio-card rounded-2xl p-10 text-center text-slate-400">
          Select a Reel script to render video.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Preview Column */}
          <div ref={previewRef} className="lg:col-span-5 studio-card rounded-2xl p-5 flex flex-col items-center justify-center gap-4 scroll-mt-16">
            <ReelPreview
              reel={reel}
              account={account}
              previewBgUrl={uploadedBg?.url || selectedClip?.thumbnailUrl || null}
              previewBgKind={uploadedBg ? uploadedBg.kind : 'image'}
            />
            {(reel.videoUrl || browserVideoUrl) && (
              <div className="w-full space-y-2">
                <a
                  href={reel.videoUrl || browserVideoUrl || '#'}
                  download={`${reel.id}.${reel.videoUrl ? 'mp4' : 'webm'}`}
                  className="btn-emerald w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm"
                >
                  <Download className="h-4 w-4" />
                  Download {reel.videoUrl ? '9:16 MP4' : '9:16 WebM'}
                </a>
                {browserVideoUrl && !reel.videoUrl && (
                  <video src={browserVideoUrl} controls className="w-full max-h-64 rounded-xl border border-white/10" />
                )}
              </div>
            )}
          </div>

          {/* Controls Column */}
          <div className="lg:col-span-7 space-y-4">
            {/* Moving HD B-Roll / Background Card */}
            <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <Film className="h-3.5 w-3.5 text-sky-400" />
                  Background Visual (Moving B-Roll / Photo)
                </h3>
                <span className={`rounded-md border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                  serverStatus.stockMedia?.configured
                    ? 'border-emerald-400/30 bg-emerald-500/15 text-emerald-300'
                    : 'border-amber-400/30 bg-amber-500/15 text-amber-300'
                }`}>
                  {serverStatus.stockMedia?.configured
                    ? `FREE STOCK: ${serverStatus.stockMedia.providers.join(' + ')}`
                    : 'NO STOCK KEY — UPLOAD OR TEMPLATE'}
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  value={stockQuery}
                  onChange={(e) => setStockQuery(e.target.value)}
                  placeholder={`Search clip (default: ${account.niche})`}
                  className="studio-input flex-1 rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSearchStock}
                  disabled={searchingStock || !serverStatus.online}
                  className="btn-ghost inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shrink-0"
                >
                  {searchingStock ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Search className="h-3.5 w-3.5 text-sky-400" />}
                  Search Clips
                </button>
                <label className={`btn-ghost inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold shrink-0 ${!serverStatus.online ? 'opacity-50 pointer-events-none' : ''}`}>
                  {uploadingBg ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5 text-emerald-400" />}
                  Upload Clip/Photo
                  <input
                    type="file"
                    accept="video/mp4,video/webm,video/quicktime,image/jpeg,image/png,image/webp"
                    onChange={handleUploadBg}
                    className="hidden"
                  />
                </label>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={useStockAuto}
                  onChange={(e) => setUseStockAuto(e.target.checked)}
                  className="accent-sky-500 h-4 w-4"
                />
                Auto-fetch a matching copyright-safe vertical clip if API key is configured
              </label>

              {uploadedBg && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                  <span className="truncate">
                    Using uploaded {uploadedBg.kind}: <strong>{uploadedBg.name}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => setUploadedBg(null)}
                    className="rounded p-1 hover:bg-white/10"
                    aria-label="Remove uploaded background"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}

              {selectedClip && !uploadedBg && (
                <div className="space-y-1 rounded-xl border border-sky-400/30 bg-sky-500/10 px-3 py-2 text-xs text-sky-200">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">
                      Selected clip: <strong>{selectedClip.title}</strong> ({selectedClip.provider} · {selectedClip.durationSec}s)
                    </span>
                    <button
                      type="button"
                      onClick={() => setSelectedClip(null)}
                      className="rounded p-1 hover:bg-white/10"
                      aria-label="Clear selected clip"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  {reel.videoUrl && (
                    <p className="text-[10px] text-amber-200/90">
                      Previewing previous render above — tap <strong>Render MP4 (FFmpeg)</strong> below to rebuild with this clip.
                    </p>
                  )}
                </div>
              )}

              {stockNote && (
                <p className="text-[11px] text-slate-400 leading-snug">{stockNote}</p>
              )}

              {stockClips.length > 0 && (
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                  {stockClips.map((clip) => {
                    const active = selectedClip?.id === clip.id && !uploadedBg;
                    return (
                      <button
                        key={clip.id}
                        type="button"
                        onClick={() => {
                          setUploadedBg(null);
                          setSelectedClip(active ? null : clip);
                        }}
                        className={`relative overflow-hidden rounded-lg border text-left transition-all ${
                          active ? 'border-sky-400 ring-2 ring-sky-400/35' : 'border-white/10 hover:border-white/30'
                        }`}
                        style={{ aspectRatio: '9 / 14' }}
                        title={`${clip.title} by ${clip.author} (${clip.license})`}
                      >
                        {clip.thumbnailUrl ? (
                          <img src={clip.thumbnailUrl} alt={clip.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-white/5 text-[9px] text-slate-400">
                            {clip.provider}
                          </div>
                        )}
                        <span className="absolute bottom-0 inset-x-0 bg-black/70 px-1 py-0.5 font-mono text-[9px] text-white truncate">
                          {clip.durationSec}s · {clip.isPortrait ? '9:16' : 'HD'}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {!serverStatus.stockMedia?.configured && (
                <p className="text-[11px] text-amber-300/85 leading-snug">
                  Tip: Get a free instant API key from <strong>pixabay.com/api/docs/</strong> and paste it as <code>PIXABAY_API_KEY</code> in Render Environment for automatic moving HD backgrounds. Meanwhile, <strong>Upload Clip/Photo</strong> works right now!
                </p>
              )}
            </div>

            {/* Templates & Render Controls */}
            <div className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Reusable Templates</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {VIDEO_TEMPLATES.map((tpl) => {
                  const selected = reel.templateId === tpl.id;
                  return (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => createOrUpdateReel({ ...reel, templateId: tpl.id })}
                      className={`rounded-xl border p-3 text-left transition-colors ${
                        selected
                          ? 'border-amber-400/45 bg-amber-500/12'
                          : 'border-white/[0.08] bg-white/[0.02] hover:bg-white/[0.05]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-white">{tpl.name}</span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[9px] text-amber-300">
                          {tpl.badge}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400 leading-snug">{tpl.description}</p>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <label className="space-y-1 text-xs text-slate-400">
                  Output Resolution
                  <select
                    value={resolution}
                    onChange={(e) => setResolution(e.target.value as '1080x1920' | '720x1280')}
                    className="studio-input w-full rounded-xl px-3 py-2 text-sm font-mono"
                  >
                    <option value="720x1280">720×1280 (Recommended · Fast Free Tier)</option>
                    <option value="1080x1920">1080×1920 (Full HD · Heavy on 512 MB)</option>
                  </select>
                </label>

                <div className="flex flex-col justify-end gap-2 text-xs text-slate-300">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeVoiceover}
                      onChange={(e) => setIncludeVoiceover(e.target.checked)}
                      className="accent-amber-500 h-4 w-4"
                    />
                    Include natural voiceover (Gemini / edge-tts / gTTS)
                  </label>
                  {reel.voiceoverUrl && includeVoiceover && (
                    <label className="inline-flex items-center gap-2 cursor-pointer text-emerald-300">
                      <input
                        type="checkbox"
                        checked={useSavedVoiceover}
                        onChange={(e) => setUseSavedVoiceover(e.target.checked)}
                        className="accent-emerald-500 h-4 w-4"
                      />
                      Reuse saved / uploaded audio track
                    </label>
                  )}
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAmbient}
                      onChange={(e) => setIncludeAmbient(e.target.checked)}
                      className="accent-emerald-500 h-4 w-4"
                    />
                    Mix ambient bed ({reel.voiceoverConfig.musicMood || 'Minimal Pulse'})
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  id="render-ffmpeg-btn"
                  type="button"
                  onClick={handleFfmpegRender}
                  disabled={rendering || !serverStatus.ffmpeg.available}
                  className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm"
                >
                  {rendering && progress === null ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
                  Render MP4 (FFmpeg)
                </button>
                <button
                  type="button"
                  onClick={handleBrowserExport}
                  disabled={rendering}
                  className="btn-ghost inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
                >
                  {progress !== null ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clapperboard className="h-4 w-4 text-sky-400" />}
                  {progress !== null ? `Rendering ${progress}%...` : 'Export Silent Video (Browser)'}
                </button>
              </div>

              {renderStatusMsg && (
                <div
                  role="status"
                  className={`flex items-start gap-2 rounded-xl border px-3 py-2.5 text-xs leading-snug ${
                    renderStatusMsg.tone === 'success'
                      ? 'border-emerald-400/35 bg-emerald-500/12 text-emerald-200'
                      : renderStatusMsg.tone === 'error'
                        ? 'border-rose-400/35 bg-rose-500/12 text-rose-200'
                        : 'border-sky-400/35 bg-sky-500/12 text-sky-200'
                  }`}
                >
                  {rendering && renderStatusMsg.tone === 'info' && (
                    <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin mt-0.5" />
                  )}
                  <span>{renderStatusMsg.text}</span>
                </div>
              )}

              <p className="text-[11px] text-slate-400">
                For voiceover + background sound + B-roll, tap <strong>Render MP4 (FFmpeg)</strong>. Browser export is visual-only.
              </p>

              {!serverStatus.ffmpeg.available && (
                <p className="text-[11px] text-amber-300/85">
                  Server FFmpeg is not connected right now — use <strong>Export Silent Video</strong> or download the SRT + FFmpeg CLI script below.
                </p>
              )}
            </div>

            {/* Utility Exports */}
            <div className="studio-card rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={handleDownloadThumb}
                className="btn-ghost inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold"
              >
                <ImageIcon className="h-3.5 w-3.5 text-amber-400" /> Thumbnail JPG
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(`${reel.id}.srt`, reel.srtContent || buildSrt(reel.scenes));
                  notify('SRT subtitle file downloaded', 'success');
                }}
                className="btn-ghost inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold"
              >
                <Subtitles className="h-3.5 w-3.5 text-sky-400" /> Download .SRT
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadTextFile(`render-${reel.id}.sh`, generateFfmpegCliScript(reel, account));
                  notify('FFmpeg CLI build script downloaded', 'success');
                }}
                className="btn-ghost inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-semibold"
              >
                <FileCode2 className="h-3.5 w-3.5 text-emerald-400" /> FFmpeg Script
              </button>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setPage('approval')}
                className="btn-emerald inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm"
              >
                <ShieldCheck className="h-4 w-4" /> Proceed to Approval Center
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
