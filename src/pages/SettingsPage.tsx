import { useState } from 'react';
import {
  ShieldCheck,
  RefreshCw,
  Download,
  Upload,
  RotateCcw,
  Smartphone,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { useApp } from '../store/AppContext';
import { apiGetMetaOAuthUrl } from '../lib/api';
import { downloadTextFile } from '../lib/format';

export function SettingsPage() {
  const {
    accounts,
    settings,
    updateSettings,
    serverStatus,
    refreshServerStatus,
    exportBackupJson,
    importBackupJson,
    resetAllDemoData,
    notify,
  } = useApp();

  const [checking, setChecking] = useState(false);

  const handleRefresh = async () => {
    setChecking(true);
    await refreshServerStatus();
    setChecking(false);
    notify('Refreshed live backend capabilities', 'info');
  };

  const handleMetaOAuth = async () => {
    try {
      const target = accounts[0]?.id || 'acc_ai';
      const res = await apiGetMetaOAuthUrl(target);
      window.open(res.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      notify((err as Error).message, 'warning');
    }
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    file.text().then((raw) => importBackupJson(raw));
    e.target.value = '';
  };

  return (
    <div className="space-y-4 max-w-4xl">
      {/* Live Capabilities */}
      <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">System & Zero-Budget Status</h2>
            <p className="text-xs text-slate-400">No paid APIs required. Everything runs free out of the box.</p>
          </div>
          <button
            type="button"
            onClick={handleRefresh}
            className="btn-ghost inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} /> Recheck
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
          {[
            { name: 'Backend API Server', ok: serverStatus.online, detail: serverStatus.online ? 'Connected (/api/*)' : 'Static Browser Mode' },
            { name: 'Human Approval Gate', ok: true, detail: 'Locked on FE + BE (403)' },
            { name: 'AI Content Engine', ok: true, detail: serverStatus.geminiConfigured ? 'Gemini Free API' : 'Local Free Engine (₹0)' },
            { name: 'FFmpeg Video Engine', ok: serverStatus.ffmpeg.available, detail: serverStatus.ffmpeg.available ? 'Studio v3 · 30fps MP4' : 'Canvas 9:16 Fallback' },
            { name: 'Voiceover Engine', ok: serverStatus.tts.available, detail: serverStatus.tts.available ? serverStatus.tts.engine : 'Web Speech API Preview' },
            { name: 'Stock Video B-Roll', ok: Boolean(serverStatus.stockMedia?.configured), detail: serverStatus.stockMedia?.configured ? serverStatus.stockMedia.providers.join(' + ') : 'Add free Pixabay/Pexels key or upload' },
            { name: 'Persistent Storage', ok: serverStatus.storageBackend === 'supabase', detail: serverStatus.storageBackend === 'supabase' ? 'Supabase DB Connected' : 'Local JSON (ephemeral on free host)' },
            { name: 'Meta Graph API', ok: serverStatus.meta.configured, detail: serverStatus.meta.configured ? 'OAuth Configured' : 'Disabled — Manual Mode' },
          ].map((item) => (
            <div key={item.name} className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-3 flex items-start gap-2.5">
              {item.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-semibold text-white">{item.name}</p>
                <p className="text-[11px] text-slate-400">{item.detail}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Owner & Approval Safety */}
      <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 text-emerald-400" /> Workspace & Approval Preferences
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-300">
          <label className="space-y-1">
            Approver / Owner Name (Logged in Audit Trail)
            <input
              value={settings.ownerName}
              onChange={(e) => updateSettings({ ownerName: e.target.value })}
              className="studio-input w-full rounded-xl px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            Default Video Resolution
            <select
              value={settings.defaultResolution}
              onChange={(e) => updateSettings({ defaultResolution: e.target.value as '1080x1920' | '720x1280' })}
              className="studio-input w-full rounded-xl px-3 py-2 text-sm font-mono"
            >
              <option value="1080x1920">1080×1920 (Full HD 9:16)</option>
              <option value="720x1280">720×1280 (Fast Android Lite)</option>
            </select>
          </label>
        </div>
        <p className="text-[11px] text-emerald-300">
          Strict Human Approval is permanently enabled — Reels cannot publish without your explicit approval.
        </p>
      </section>

      {/* Meta OAuth Connection */}
      <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Official Meta Instagram Graph API (No Passwords Ever)</h3>
        <p className="text-xs text-slate-400 leading-relaxed">
          To enable automatic publishing, add <code>META_APP_ID</code>, <code>META_APP_SECRET</code>, and <code>META_REDIRECT_URI</code> to your server <code>.env</code> following <code>docs/META_INSTAGRAM_SETUP.md</code>. Never paste Instagram passwords anywhere.
        </p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleMetaOAuth}
            disabled={!serverStatus.meta.configured}
            className="btn-primary inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs"
          >
            <ExternalLink className="h-3.5 w-3.5" /> Connect via Official Meta OAuth
          </button>
          <span className="self-center text-[11px] text-slate-400">
            {serverStatus.meta.configured ? 'Ready to authorize' : 'Disabled until Meta env credentials are set'}
          </span>
        </div>
      </section>

      {/* Android PWA Install Tip */}
      <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-2">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Smartphone className="h-4 w-4 text-sky-400" /> Use on Android Like a Native App
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed">
          Open this dashboard in <strong>Chrome on Android</strong> → tap <strong>⋮ Menu</strong> → <strong>Add to Home screen</strong> → <strong>Install</strong>.
          Full instructions are saved in <code>docs/ANDROID_GUIDE.md</code> and <code>docs/DEPLOY_FREE.md</code>.
        </p>
      </section>

      {/* Backup / Restore */}
      <section className="studio-card rounded-2xl p-4 sm:p-5 space-y-3">
        <h3 className="text-sm font-bold text-white">Local Backup & Reset</h3>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              downloadTextFile(`reel-factory-backup-${new Date().toISOString().slice(0, 10)}.json`, exportBackupJson(), 'application/json');
              notify('Backup JSON downloaded', 'success');
            }}
            className="btn-ghost inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON Backup
          </button>
          <label className="btn-ghost inline-flex cursor-pointer items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold">
            <Upload className="h-3.5 w-3.5" /> Import Backup
            <input type="file" accept="application/json" onChange={handleImportFile} className="hidden" />
          </label>
          <button
            type="button"
            onClick={resetAllDemoData}
            className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
        </div>
      </section>
    </div>
  );
}
