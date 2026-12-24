import { useEffect, useState } from 'react';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';
import type { InstagramAccount, Reel } from '../types';
import { totalDuration } from '../lib/format';

interface ReelPreviewProps {
  reel: Reel;
  account: InstagramAccount;
  compact?: boolean;
  previewBgUrl?: string | null;
  previewBgKind?: 'video' | 'image' | null;
}

export function ReelPreview({
  reel,
  account,
  compact = false,
  previewBgUrl = null,
  previewBgKind = 'image',
}: ReelPreviewProps) {
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [sceneIdx, setSceneIdx] = useState(0);
  const scenes = reel.scenes.length > 0
    ? reel.scenes
    : [{ id: 's0', label: 'REEL', durationSec: 5, captionText: reel.hook || reel.title, narration: reel.hook || reel.title, visualPrompt: '' }];

  const current = scenes[sceneIdx % scenes.length];
  const dur = Math.max(4, totalDuration(scenes));

  useEffect(() => {
    setSceneIdx(0);
    setPlaying(false);
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }, [reel.id]);

  // Stop speech when unmounting or pausing
  useEffect(() => {
    if (!playing || muted) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      return;
    }
    if (reel.videoUrl || compact) return;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      const line = (current.narration || current.captionText || reel.title || '').trim();
      if (line) {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(line);
        utter.rate = Math.max(0.75, Math.min(1.4, (reel.voiceoverConfig?.speed || 158) / 158));
        utter.pitch = Math.max(0.6, Math.min(1.4, (reel.voiceoverConfig?.pitch || 46) / 48));
        window.speechSynthesis.speak(utter);
      }
    }
  }, [playing, muted, sceneIdx, current.narration, current.captionText, reel.title, reel.videoUrl, reel.voiceoverConfig, compact]);

  useEffect(() => {
    if (!playing) return;
    const ms = Math.max(2400, (current.durationSec || 4) * 750);
    const timer = window.setTimeout(() => {
      setSceneIdx((prev) => (prev + 1) % scenes.length);
    }, ms);
    return () => window.clearTimeout(timer);
  }, [playing, current.durationSec, scenes.length]);

  const progress = ((sceneIdx + 1) / scenes.length) * 100;
  const tpl = reel.templateId || 'kinetic-obsidian';
  const showBg = Boolean(previewBgUrl) && !reel.videoUrl;

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl ${
          compact ? 'max-w-[200px]' : 'max-w-[270px]'
        }`}
        style={{
          aspectRatio: '9 / 16',
          background: `radial-gradient(circle at 20% 20%, ${account.primaryColor}38 0%, ${account.secondaryColor || '#0d1117'} 55%, #05070a 100%)`,
        }}
      >
        {/* Top brand bar */}
        <div className="absolute inset-x-0 top-0 z-20 h-1.5" style={{ background: account.primaryColor }} />

        {/* If a real rendered MP4 video exists, show it natively with sound enabled */}
        {reel.videoUrl && !compact ? (
          <>
            <video
              key={reel.videoUrl}
              src={reel.videoUrl}
              poster={reel.thumbnailUrl || undefined}
              controls
              playsInline
              muted={false}
              preload="metadata"
              className="h-full w-full object-cover"
            />
            <span className="pointer-events-none absolute left-2 top-3 z-20 rounded bg-emerald-500/90 px-1.5 py-0.5 font-mono text-[8px] font-bold uppercase text-[#04130d]">
              Rendered MP4
            </span>
          </>
        ) : (
          <>
            {/* Live B-Roll Background Preview (shows selected Pixabay clip / uploaded photo or video immediately!) */}
            {showBg && previewBgKind === 'video' ? (
              <video
                src={previewBgUrl || undefined}
                autoPlay
                loop
                muted
                playsInline
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : showBg ? (
              <img
                src={previewBgUrl || undefined}
                alt="Selected background preview"
                className="absolute inset-0 h-full w-full object-cover"
              />
            ) : null}

            {/* Subtle dark scrim so captions pop over bright clips */}
            <div
              className="absolute inset-0"
              style={{
                background: showBg
                  ? 'linear-gradient(180deg, rgba(0,0,0,0.42) 0%, rgba(0,0,0,0.22) 50%, rgba(0,0,0,0.52) 100%)'
                  : 'transparent',
              }}
            />

            <div className="relative z-10 flex h-full flex-col justify-between p-4">
              <div className="mt-2 flex items-center justify-between gap-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-200/90">
                <span className="truncate drop-shadow">{account.name}</span>
                <span className="rounded bg-black/45 px-1.5 py-0.5 font-mono text-[8px] shrink-0">
                  {showBg ? 'B-ROLL' : reel.format}
                </span>
              </div>

              <div
                className={`my-auto px-3.5 py-6 text-center ${
                  tpl === 'editorial-luxury'
                    ? 'rounded-lg border border-amber-300/45 bg-black/25'
                    : tpl === 'minimal-type'
                      ? 'bg-transparent'
                      : 'rounded-xl border border-white/15 bg-black/30 backdrop-blur-[2px]'
                }`}
                style={tpl === 'editorial-luxury' ? { borderColor: `${account.primaryColor}88` } : undefined}
              >
                <p
                  className="mb-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em] drop-shadow"
                  style={{ color: account.accentColor }}
                >
                  {current.label}
                </p>
                <p
                  className={`font-bold leading-snug text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)] ${compact ? 'text-xs' : 'text-[15px]'}`}
                  style={tpl === 'editorial-luxury' ? { fontFamily: 'Georgia, serif' } : undefined}
                >
                  {current.captionText || current.narration || reel.title}
                </p>
              </div>

              <div className="space-y-2 pb-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-mono font-semibold drop-shadow" style={{ color: account.primaryColor }}>
                    {account.username}
                  </span>
                  <span className="flex items-center gap-1 font-mono text-slate-200/90 drop-shadow">
                    <Volume2 className="h-3 w-3" /> {dur}s
                  </span>
                </div>
                <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full transition-all duration-500"
                    style={{ width: `${progress}%`, background: account.accentColor }}
                  />
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      {!reel.videoUrl && !compact && (
        <div className="flex flex-col items-center gap-1.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="btn-ghost flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
            >
              {playing ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {playing ? 'Pause Preview' : 'Play Scenes + Voice'}
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              aria-label={muted ? 'Unmute preview voice' : 'Mute preview voice'}
              className="btn-ghost flex items-center justify-center rounded-lg p-1.5 text-xs"
            >
              {muted ? <VolumeX className="h-3.5 w-3.5 text-slate-400" /> : <Volume2 className="h-3.5 w-3.5 text-emerald-400" />}
            </button>
            <span className="font-mono text-[11px] text-slate-400">
              {sceneIdx + 1}/{scenes.length}
            </span>
          </div>
          {showBg && (
            <p className="text-[10px] text-sky-300/85">
              Live B-roll preview — tap <strong>Render MP4 (FFmpeg)</strong> below to build final video
            </p>
          )}
        </div>
      )}
    </div>
  );
}
