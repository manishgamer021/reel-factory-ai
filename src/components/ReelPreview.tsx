import { useEffect, useState } from 'react';
import { Play, Pause, Volume2, VolumeX } from 'lucide-react';
import type { InstagramAccount, Reel } from '../types';
import { totalDuration } from '../lib/format';

interface ReelPreviewProps {
  reel: Reel;
  account: InstagramAccount;
  compact?: boolean;
}

export function ReelPreview({ reel, account, compact = false }: ReelPreviewProps) {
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

  return (
    <div className="flex flex-col items-center gap-2.5">
      <div
        className={`relative w-full overflow-hidden rounded-2xl border border-white/10 shadow-2xl ${
          compact ? 'max-w-[200px]' : 'max-w-[270px]'
        }`}
        style={{
          aspectRatio: '9 / 16',
          background: `linear-gradient(165deg, ${account.secondaryColor || '#0d1117'} 0%, #05070a 100%)`,
        }}
      >
        {/* Top brand bar */}
        <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: account.primaryColor }} />

        {/* If a real rendered MP4 video exists, show it natively with sound enabled */}
        {reel.videoUrl && !compact ? (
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
        ) : (
          <div className="flex h-full flex-col justify-between p-4">
            <div className="mt-2 flex items-center justify-between text-[9px] font-semibold uppercase tracking-[0.14em] text-slate-300/80">
              <span className="truncate">{account.name}</span>
              <span className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-[8px]">{reel.format}</span>
            </div>

            <div className="my-auto rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-6 text-center backdrop-blur-sm">
              <p
                className="mb-2.5 font-mono text-[10px] font-bold uppercase tracking-[0.18em]"
                style={{ color: account.accentColor }}
              >
                {current.label}
              </p>
              <p className={`font-bold leading-snug text-white ${compact ? 'text-xs' : 'text-[15px]'}`}>
                {current.captionText || current.narration || reel.title}
              </p>
            </div>

            <div className="space-y-2.5 pb-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-mono font-semibold" style={{ color: account.primaryColor }}>
                  {account.username}
                </span>
                <span className="flex items-center gap-1 font-mono text-slate-400">
                  <Volume2 className="h-3 w-3" /> {dur}s
                </span>
              </div>
              <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full transition-all duration-500"
                  style={{ width: `${progress}%`, background: account.accentColor }}
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {!reel.videoUrl && !compact && (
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
      )}
    </div>
  );
}
