import { useState } from 'react';
import {
  Clapperboard,
  Download,
  FileCode2,
  Loader2,
  ShieldCheck,
  Subtitles,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { VIDEO_TEMPLATES } from '../data/seedData';
import { ReelPreview } from '../components/ReelPreview';
import { apiRenderVideo } from '../lib/api';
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

  const [resolution, setResolution] = useState<'1080x1920' | '720x1280'>(
    settings.defaultResolution || '720x1280'
  );
  const [includeVoiceover, setIncludeVoiceover] = useState(true);
  const [includeAmbient, setIncludeAmbient] = useState(true);
  const [useSavedVoiceover, setUseSavedVoiceover] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [browserVideoUrl, setBrowserVideoUrl] = useState<string | null>(null);

  const handleFfmpegRender = async () => {
    if (!reel || !account) return;
    setRendering(true);
    setProgress(null);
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
      });
      createOrUpdateReel({
        ...reel,
        videoUrl: res.videoUrl,
        thumbnailUrl: res.thumbnailUrl,
        voiceoverUrl: res.voiceoverUrl || reel.voiceoverUrl,
        srtContent: res.srtContent,
      });
      if (includeVoiceover && !res.hasVoiceover) {
        notify(`Video rendered, but voiceover failed (${res.voiceError || 'TTS unavailable'}).`, 'warning');
      } else {
        const audioTag = res.hasVoiceover
          ? `${res.voiceEngine || 'voice'}${res.hasAmbientMusic ? ` + ${res.musicMood}` : ''}`
          : (res.hasAmbientMusic ? `${res.musicMood} only` : 'silent');
        notify(`Rendered ${res.resolution} ${res.fps || 30}fps MP4 (${audioTag}, ${(res.sizeBytes / 1024).toFixed(0)} KB)`, 'success');
      }
    } catch (err) {
      notify((err as Error).message || 'FFmpeg render failed — try 720×1280 resolution.', 'error');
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
            9:16 Automated Video Production Studio
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Vertical 1080×1920 MP4 output via server FFmpeg, plus browser Canvas exporter & SRT/FFmpeg script fallbacks.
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
              {accounts.find((a) => a.id === r.accountId)?.name}: {r.title.slice(0, 32)}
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
          <div className="lg:col-span-5 studio-card rounded-2xl p-5 flex flex-col items-center justify-center gap-4">
            <ReelPreview reel={reel} account={account} />
            {(reel.videoUrl || browserVideoUrl) && (
              <div className="w-full space-y-2">
                <a
                  href={reel.videoUrl || browserVideoUrl || '#'}
                  download={`${reel.id}.${reel.videoUrl ? 'mp4' : 'webm'}`}
                  className="btn-emerald w-full inline-flex items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm"
                >
                  <Download className="h-4 w-4" />
                  Download {reel.videoUrl ? '1080×1920 MP4' : '9:16 WebM'}
                </a>
                {browserVideoUrl && !reel.videoUrl && (
                  <video src={browserVideoUrl} controls className="w-full max-h-64 rounded-xl border border-white/10" />
                )}
              </div>
            )}
          </div>

          {/* Controls Column */}
          <div className="lg:col-span-7 space-y-4">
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
                    <option value="1080x1920">1080×1920 (Full HD 9:16)</option>
                    <option value="720x1280">720×1280 (Fast Android Lite)</option>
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
                    Include natural voiceover (gTTS / edge-tts / espeak)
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
              <p className="text-[11px] text-slate-400">
                For voiceover + background sound, tap <strong>Render MP4 (FFmpeg)</strong>. Browser export is visual-only (no audio track).
              </p>

              {!serverStatus.ffmpeg.available && (
                <p className="text-[11px] text-amber-300/85">
                  Server FFmpeg is not connected right now — use <strong>Export in Browser</strong> or download the SRT + FFmpeg CLI script below.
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
