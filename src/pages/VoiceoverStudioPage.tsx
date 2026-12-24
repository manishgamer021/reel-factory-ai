import { useState } from 'react';
import { Mic, Volume2, Square, Download, Loader2, Music2 } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { apiSynthesizeVoice } from '../lib/api';

const VOICE_OPTIONS = [
  { id: 'en-us', label: 'US English (Clear)' },
  { id: 'en-gb', label: 'British English (Editorial)' },
  { id: 'en-in', label: 'Indian English (Neutral)' },
  { id: 'en-us+m3', label: 'Deep Narrator (Male)' },
  { id: 'en-us+f3', label: 'Bright Narrator (Female)' },
];

const MUSIC_MOODS = ['Minimal Pulse', 'Warm Focus', 'Deep Cinematic', 'None'] as const;

export function VoiceoverStudioPage() {
  const {
    reels,
    accounts,
    activeAccountId,
    selectedReelId,
    setSelectedReelId,
    createOrUpdateReel,
    serverStatus,
    notify,
  } = useApp();

  const filtered = activeAccountId === 'all' ? reels : reels.filter((r) => r.accountId === activeAccountId);
  const reel = filtered.find((r) => r.id === selectedReelId) || filtered[0] || null;

  const [voice, setVoice] = useState(reel?.voiceoverConfig.voice || 'en-us');
  const [speed, setSpeed] = useState(reel?.voiceoverConfig.speed || 158);
  const [pitch, setPitch] = useState(reel?.voiceoverConfig.pitch || 46);
  const [musicMood, setMusicMood] = useState<typeof MUSIC_MOODS[number]>(
    reel?.voiceoverConfig.musicMood || 'Minimal Pulse'
  );
  const [speaking, setSpeaking] = useState(false);
  const [generating, setGenerating] = useState(false);

  const scriptText = reel
    ? reel.scenes
        .map((s) => s.narration.trim())
        .filter(Boolean)
        .map((line) => (/[.!?]$/.test(line) ? line : `${line}.`))
        .join(' ') || reel.scriptBody
    : '';

  const handleBrowserPreview = () => {
    if (!('speechSynthesis' in window)) {
      notify('Browser speech synthesis unavailable on this device.', 'error');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const utter = new SpeechSynthesisUtterance(scriptText);
    utter.rate = Math.max(0.7, Math.min(1.5, speed / 158));
    utter.pitch = Math.max(0.5, Math.min(1.5, pitch / 48));
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utter);
  };

  const handleServerSynthesize = async () => {
    if (!reel) return;
    setGenerating(true);
    try {
      const res = await apiSynthesizeVoice({
        text: scriptText,
        voice,
        speed,
        pitch,
        reelId: reel.id,
      });
      createOrUpdateReel({
        ...reel,
        voiceoverUrl: res.audioUrl,
        voiceoverConfig: {
          voice,
          speed,
          pitch,
          ambientMusic: musicMood !== 'None',
          musicMood,
        },
      });
      notify(`Real WAV voiceover generated via ${res.engine}`, 'success');
    } catch (err) {
      notify((err as Error).message || 'Backend TTS unavailable — use Browser Preview.', 'warning');
    } finally {
      setGenerating(false);
    }
  };

  const saveVoiceSettings = () => {
    if (!reel) return;
    createOrUpdateReel({
      ...reel,
      voiceoverConfig: {
        voice,
        speed,
        pitch,
        ambientMusic: musicMood !== 'None',
        musicMood,
      },
    });
    notify('Saved voiceover settings for video render', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Mic className="h-4.5 w-4.5 text-sky-400" />
            Zero-Budget Voiceover Studio
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Preview instantly with your Android browser voice engine, or synthesize a real <code className="text-slate-300">.wav</code> file via free open-source <code className="text-slate-300">espeak-ng</code>.
          </p>
        </div>
        <select
          value={reel?.id || ''}
          onChange={(e) => setSelectedReelId(e.target.value)}
          className="studio-input rounded-xl px-3 py-2 text-xs font-semibold max-w-xs"
        >
          {filtered.map((r) => (
            <option key={r.id} value={r.id}>
              {accounts.find((a) => a.id === r.accountId)?.name} — {r.title}
            </option>
          ))}
        </select>
      </div>

      {!reel ? (
        <div className="studio-card rounded-2xl p-10 text-center text-slate-400">
          Create a Reel script first to generate voiceovers.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 studio-card rounded-2xl p-4 sm:p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Narration Script</h3>
            <div className="rounded-xl border border-white/[0.08] bg-[#0b0f14] p-4 text-sm text-slate-200 leading-relaxed whitespace-pre-wrap">
              {scriptText}
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleBrowserPreview}
                className="btn-ghost inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold"
              >
                {speaking ? <Square className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-sky-400" />}
                {speaking ? 'Stop Browser Preview' : 'Preview Voice (Free)'}
              </button>
              <button
                type="button"
                onClick={handleServerSynthesize}
                disabled={generating || !serverStatus.tts.available}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm"
              >
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
                Generate WAV (espeak-ng)
              </button>
            </div>

            {!serverStatus.tts.available && (
              <p className="text-[11px] text-amber-300/85">
                Server `espeak-ng` is offline in pure browser mode — Preview Voice works right on your Android phone, or upload your own voice recording in Video Production.
              </p>
            )}

            {reel.voiceoverUrl && (
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                  <span>Rendered Voiceover Track</span>
                  <a
                    href={reel.voiceoverUrl}
                    download
                    className="inline-flex items-center gap-1 underline"
                  >
                    <Download className="h-3.5 w-3.5" /> Download WAV
                  </a>
                </div>
                <audio src={reel.voiceoverUrl} controls className="w-full h-9" />
              </div>
            )}
          </div>

          <div className="lg:col-span-5 studio-card rounded-2xl p-4 sm:p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">Voice & Ambient Bed</h3>

            <label className="block space-y-1 text-xs text-slate-400">
              Voice Profile
              <select
                value={voice}
                onChange={(e) => setVoice(e.target.value)}
                className="studio-input w-full rounded-xl px-3 py-2 text-sm"
              >
                {VOICE_OPTIONS.map((v) => (
                  <option key={v.id} value={v.id}>{v.label}</option>
                ))}
              </select>
            </label>

            <label className="block space-y-1 text-xs text-slate-400">
              Speaking Speed: <span className="font-mono text-white">{speed} wpm</span>
              <input
                type="range"
                min={110}
                max={220}
                value={speed}
                onChange={(e) => setSpeed(Number(e.target.value))}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block space-y-1 text-xs text-slate-400">
              Pitch: <span className="font-mono text-white">{pitch}</span>
              <input
                type="range"
                min={20}
                max={80}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full accent-emerald-500"
              />
            </label>

            <div className="space-y-1.5">
              <p className="text-xs text-slate-400 flex items-center gap-1.5">
                <Music2 className="h-3.5 w-3.5 text-amber-400" /> Background Audio Bed (Copyright-Free)
              </p>
              <div className="grid grid-cols-2 gap-2">
                {MUSIC_MOODS.map((mood) => (
                  <button
                    key={mood}
                    type="button"
                    onClick={() => setMusicMood(mood)}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-semibold ${
                      musicMood === mood
                        ? 'border-amber-400/40 bg-amber-500/15 text-amber-200'
                        : 'border-white/10 bg-white/[0.03] text-slate-400'
                    }`}
                  >
                    {mood}
                  </button>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={saveVoiceSettings}
              className="btn-ghost w-full rounded-xl py-2.5 text-sm font-semibold"
            >
              Save Voice Config
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
