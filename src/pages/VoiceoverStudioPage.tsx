import { useState } from 'react';
import { Mic, Volume2, Square, Download, Loader2, Music2, Upload } from 'lucide-react';
import { useApp } from '../store/AppContext';
import { apiSynthesizeVoice, apiUploadVoice } from '../lib/api';

const VOICE_OPTIONS = [
  { id: 'en-IN-PrabhatNeural', label: 'Indian English — Male (Natural)' },
  { id: 'en-IN-NeerjaNeural', label: 'Indian English — Female (Natural)' },
  { id: 'hi-IN-MadhurNeural', label: 'Hindi — Male (Natural)' },
  { id: 'hi-IN-SwaraNeural', label: 'Hindi — Female (Natural)' },
  { id: 'en-US-AndrewNeural', label: 'US Studio — Male' },
  { id: 'en-US-AriaNeural', label: 'US Studio — Female' },
  { id: 'en-GB-RyanNeural', label: 'British Editorial — Male' },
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

  const [voice, setVoice] = useState(reel?.voiceoverConfig.voice || 'en-IN-PrabhatNeural');
  const [speed, setSpeed] = useState(reel?.voiceoverConfig.speed || 158);
  const [pitch, setPitch] = useState(reel?.voiceoverConfig.pitch || 46);
  const [musicMood, setMusicMood] = useState<typeof MUSIC_MOODS[number]>(
    reel?.voiceoverConfig.musicMood || 'Minimal Pulse'
  );
  const [speaking, setSpeaking] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [uploading, setUploading] = useState(false);

  const scriptText = reel
    ? reel.scenes
        .map((s) => s.narration.trim())
        .filter(Boolean)
        .map((line) => (/[.!?।]$/.test(line) ? line : `${line}.`))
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
        preferredEngine: 'auto',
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
      notify(`Natural voiceover generated via ${res.engine}`, 'success');
    } catch (err) {
      notify((err as Error).message || 'Backend TTS unavailable — use Browser Preview or Upload MP3.', 'warning');
    } finally {
      setGenerating(false);
    }
  };

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !reel) return;
    if (file.size > 10 * 1024 * 1024) {
      notify('Audio file must be under 10 MB.', 'error');
      return;
    }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await apiUploadVoice({
          base64Data: String(reader.result || ''),
          originalName: file.name,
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
        notify(`Uploaded "${file.name}" — ready for video render!`, 'success');
      } catch (err) {
        notify((err as Error).message || 'Upload failed.', 'error');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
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
    notify('Saved voiceover & music mood for video render', 'success');
  };

  return (
    <div className="space-y-4">
      <div className="studio-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Mic className="h-4.5 w-4.5 text-sky-400" />
            Natural Voiceover Studio (₹0)
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Priority waterfall: <strong className="text-emerald-300">Gemini 3.8 Studio TTS</strong> (if key set) → <strong className="text-slate-200">edge-tts Neural</strong> → <code className="text-slate-300">gTTS</code> → <code className="text-slate-300">espeak-ng</code>, or upload your own MP3/WAV.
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
                {speaking ? 'Stop Preview' : 'Preview Voice'}
              </button>
              <button
                type="button"
                onClick={handleServerSynthesize}
                disabled={generating || !serverStatus.tts.available}
                className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm"
              >
                {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Mic className="h-4 w-4" />}
                Generate Natural Voice
              </button>
              <label className={`btn-ghost inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold ${!serverStatus.online ? 'opacity-50 pointer-events-none' : ''}`}>
                {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4 text-emerald-400" />}
                Upload MP3 / WAV
                <input
                  type="file"
                  accept="audio/*"
                  onChange={handleUploadAudio}
                  className="hidden"
                />
              </label>
            </div>

            <p className="text-[11px] text-slate-400">
              Active backend TTS stack: <span className="font-mono text-emerald-300">{serverStatus.tts.engine}</span>
            </p>

            {reel.voiceoverUrl && (
              <div className="rounded-xl border border-emerald-400/25 bg-emerald-500/[0.06] p-3.5 space-y-2">
                <div className="flex items-center justify-between text-xs font-semibold text-emerald-300">
                  <span>Saved Voiceover Track (ready for Video Production)</span>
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
              Voice Profile (Hindi & English)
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
              Pitch (fallback tuner): <span className="font-mono text-white">{pitch}</span>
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
                <Music2 className="h-3.5 w-3.5 text-amber-400" /> Background Music Mood (Copyright-Free)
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
