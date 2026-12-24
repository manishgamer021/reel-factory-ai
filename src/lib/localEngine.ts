import type { FactCheckItem, InstagramAccount, Reel, ReelFormat, ReelIdea, SceneItem } from '../types';
import { buildSrt, fingerprint, uid } from './format';

const BANK: Record<string, { topics: string[]; hooks: string[]; tags: string[]; ctas: string[] }> = {
  'Luxury Lifestyle': {
    topics: [
      'Why quiet wealth avoids flashy logos',
      'Inside the psychology of understated watches',
      '3 morning habits of hospitality founders',
      'Why bespoke fit outlasts ten trend cycles',
      'Minimalist spaces: why silence signals confidence',
      'How timeless brands engineer calm scarcity',
    ],
    hooks: [
      'True wealth never introduces itself—here is why.',
      'Loud logos fade. This quiet detail lasts decades.',
      'Most people confuse spending money with owning time.',
      'The rarest luxury in 2026 costs zero rupees.',
    ],
    tags: ['#QuietLuxury', '#LuxuryMindset', '#TimelessStyle', '#MinimalistLiving', '#ElevatedLifestyle', '#OldMoneyAesthetic'],
    ctas: ['Save this for your next milestone.', 'Follow for daily understated luxury insights.'],
  },
  Motivation: {
    topics: [
      'The 2-minute rule that breaks procrastination',
      'Why discipline beats motivation on hard days',
      'Rebuilding self-respect with micro-promises',
      'The silent cost of waiting for Monday',
      'One mental shift that quiets overthinking',
      'Compounding power of 1% daily execution',
    ],
    hooks: [
      'No one is coming to push you—and that is your edge.',
      'Motivation expires by noon. Do this instead.',
      'You are one boring habit away from a new year.',
      'Confidence grows in quiet hours nobody applauds.',
    ],
    tags: ['#DailyDiscipline', '#MindsetShift', '#SelfMastery', '#ConsistencyWins', '#StoicMindset', '#FocusMode'],
    ctas: ['Save this for the morning you feel stuck.', 'Comment LOCKED IN if you show up today.'],
  },
  'AI and Technology': {
    topics: [
      'How open-source AI agents automate tasks for ₹0',
      'Why context beats copy-pasted prompt hacks',
      '3 free browser tools that feel like paid apps',
      'What RAG actually means in 30 seconds',
      'How video compression shrinks giant files cleanly',
      '5 phone privacy habits everyone needs today',
    ],
    hooks: [
      'Stop paying for software open-source already solved.',
      'This free AI workflow saves three hours every week.',
      'Most people use AI like a search bar—do this instead.',
      'Your Android phone can already run this workflow.',
    ],
    tags: ['#AITools', '#TechExplained', '#OpenSourceAI', '#FutureTech', '#AutomationTips', '#DigitalWorkflow'],
    ctas: ['Save this breakdown before you forget it.', 'Follow for daily ₹0 AI & tech guides.'],
  },
  'Business and Finance': {
    topics: [
      'Why cash flow beats paper profit every time',
      '3 pricing mistakes that shrink solo profits',
      'Compound interest explained visually in 30s',
      'Emergency runway: the calmest financial asset',
      'Assets vs liabilities in one simple sentence',
      'How small brands earn repeat referrals organically',
    ],
    hooks: [
      'Revenue makes headlines. Cash flow keeps lights on.',
      'One pricing tweak can change your entire margin.',
      'Most beginners make this money error in year one.',
      'Before spending your next bonus, run this filter.',
    ],
    tags: ['#SmartMoney', '#BusinessStrategy', '#PersonalFinance', '#CashFlow', '#FounderLessons', '#FinancialLiteracy'],
    ctas: ['Save this before your next money decision.', 'Follow for hype-free business breakdowns.'],
  },
  'Facts and Knowledge': {
    topics: [
      'Why honey stays edible across centuries',
      'How subsea cables move global internet data',
      'Why sunsets turn amber and crimson',
      'How Roman concrete repairs tiny hairline cracks',
      'Why planes fly curved paths on flat maps',
      'How GPS satellites adjust for relativity daily',
    ],
    hooks: [
      'You use this daily, yet few know how it works.',
      'This 2,000-year-old trick still impresses engineers.',
      'Most maps hide this simple physics secret.',
      'Wait until you hear why this tiny detail matters.',
    ],
    tags: ['#MindBlowingFacts', '#DidYouKnow', '#ScienceExplained', '#DailyKnowledge', '#CuriousMinds', '#WorldFacts'],
    ctas: ['Save this fact to share later.', 'Did you already know this? Comment Yes or No.'],
  },
};

export function scoreReelQuality(input: {
  hook: string;
  scriptBody: string;
  caption: string;
  hashtags: string[];
  cta: string;
  scenes: SceneItem[];
}): { score: number; notes: string[] } {
  let score = 50;
  const notes: string[] = [];
  if (input.hook.trim().length >= 18 && input.hook.trim().length <= 120) score += 12;
  else notes.push('Keep the opening hook between 18–120 characters for quick retention.');

  const words = input.scriptBody.trim().split(/\s+/).filter(Boolean).length;
  if (words >= 35 && words <= 165) score += 12;
  else notes.push(`Script has ${words} words; aim for 35–165 words for a tight Reel.`);

  if (input.scenes.length >= 3) score += 10;
  else notes.push('Use at least 3 distinct scenes for pacing.');

  if (input.hashtags.length >= 3 && input.hashtags.length <= 10) score += 8;
  else notes.push('Keep hashtags focused (3–10 tags).');

  if (input.cta.trim().length >= 10) score += 8;
  else notes.push('Add a clear CTA (save, comment, or follow).');

  if (input.caption.trim().length < 30) {
    score = Math.max(0, score - 5);
    notes.push('Add context in the caption to lift saves.');
  }
  if (notes.length === 0) notes.push('Strong hook, balanced length, clean scene count & focused hashtags.');
  return { score: Math.min(100, score), notes };
}

export function generateIdeasLocal(
  account: InstagramAccount,
  format: ReelFormat,
  count: number,
  existingFingerprints: string[]
): ReelIdea[] {
  const bank = BANK[account.niche] || BANK['Facts and Knowledge'];
  const used = new Set(existingFingerprints);
  const ideas: ReelIdea[] = [];

  for (let i = 0; i < count; i++) {
    const unused = bank.topics.filter((t) => !used.has(fingerprint(t)));
    const base = unused.length > 0 ? unused[i % unused.length] : `${bank.topics[i % bank.topics.length]} (${format} #${Math.floor(10 + Math.random() * 89)})`;
    const fp = fingerprint(base);
    used.add(fp);
    ideas.push({
      id: uid('idea'),
      accountId: account.id,
      topic: base,
      hook: bank.hooks[(i + Math.floor(Math.random() * bank.hooks.length)) % bank.hooks.length],
      format,
      angle: `${account.contentTone} · tailored for ${account.name}`,
      cta: bank.ctas[i % bank.ctas.length],
      status: 'new',
      engineSource: 'local_free',
      fingerprint: fp,
      createdAt: new Date().toISOString(),
    });
  }
  return ideas;
}

export function generateReelDraftLocal(
  account: InstagramAccount,
  format: ReelFormat,
  topic?: string,
  hook?: string
): Omit<Reel, 'id' | 'accountId' | 'createdAt' | 'updatedAt' | 'approvalStatus' | 'publishStatus'> {
  const bank = BANK[account.niche] || BANK['Facts and Knowledge'];
  const chosenTopic = topic?.trim() || bank.topics[Math.floor(Math.random() * bank.topics.length)];
  const chosenHook = hook?.trim() || bank.hooks[Math.floor(Math.random() * bank.hooks.length)];
  const cta = bank.ctas[0];

  const scenes: SceneItem[] =
    format === 'Listicles'
      ? [
          { id: uid('s'), label: 'HOOK', durationSec: 4, narration: chosenHook, visualPrompt: 'Bold title reveal', captionText: chosenHook },
          { id: uid('s'), label: '01 · CORE', durationSec: 5, narration: `First, strip back complexity around ${chosenTopic.toLowerCase()}.`, visualPrompt: 'Numbered 01 frame', captionText: '01 · Strip back complexity' },
          { id: uid('s'), label: '02 · ACTION', durationSec: 5, narration: 'Second, make your best habit the easiest default.', visualPrompt: 'Numbered 02 frame', captionText: '02 · Make smart moves effortless' },
          { id: uid('s'), label: '03 · REVIEW', durationSec: 5, narration: 'Third, review weekly and drop what brings zero return.', visualPrompt: 'Numbered 03 frame', captionText: '03 · Cut low-signal noise weekly' },
          { id: uid('s'), label: 'CTA', durationSec: 4, narration: cta, visualPrompt: `Branded ${account.username} outro`, captionText: `${cta} · ${account.username}` },
        ]
      : [
          { id: uid('s'), label: 'HOOK', durationSec: 4, narration: chosenHook, visualPrompt: 'High-contrast opening card', captionText: chosenHook },
          { id: uid('s'), label: 'CONTEXT', durationSec: 6, narration: `Most people miss the simple principle behind ${chosenTopic.toLowerCase()}.`, visualPrompt: 'Subtle dark editorial card', captionText: 'The core principle most people miss' },
          { id: uid('s'), label: 'BREAKDOWN', durationSec: 7, narration: 'Focus on clear signal, measurable steps, and steady repetition instead of chasing hype.', visualPrompt: 'Three kinetic markers', captionText: 'Signal -> Action -> Consistency' },
          { id: uid('s'), label: 'CTA', durationSec: 4, narration: cta, visualPrompt: `Branded ${account.username} end screen`, captionText: `${cta} · ${account.username}` },
        ];

  const scriptBody = scenes.map((s) => s.narration).join(' ');
  const hashtags = [...bank.tags];
  const caption = `${chosenHook}\n\nQuick ${format.toLowerCase()} note on: ${chosenTopic}.\n\n${cta}\n\n${hashtags.join(' ')}`;
  const factChecks: FactCheckItem[] = [
    {
      id: uid('fc'),
      claim: `Verify any numbers or dates tied to "${chosenTopic}"`,
      status: 'needs_review',
      note: 'Generated by Local Free Engine. Confirm factual details before approving.',
    },
    {
      id: uid('fc'),
      claim: 'Copyright-safe audio & visual structure',
      status: 'verified',
      note: 'Uses original typography templates and royalty-free/synthesized beds only.',
    },
  ];
  const quality = scoreReelQuality({ hook: chosenHook, scriptBody, caption, hashtags, cta, scenes });

  return {
    title: chosenTopic,
    format,
    hook: chosenHook,
    scriptBody,
    scenes,
    caption,
    hashtags,
    cta,
    factChecks,
    qualityScore: quality.score,
    qualityNotes: quality.notes,
    templateId: 'kinetic-obsidian',
    voiceoverConfig: { voice: 'en-us', speed: 158, pitch: 46, ambientMusic: true, musicMood: 'Minimal Pulse' },
    srtContent: buildSrt(scenes),
    scheduledFor: new Date(Date.now() + 86_400_000).toISOString(),
    engineSource: 'local_free',
  };
}
