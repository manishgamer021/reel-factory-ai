import crypto from 'node:crypto';

const NICHE_LIBRARY = {
  'Luxury Lifestyle': {
    topics: [
      'Why quiet wealth avoids flashy logos',
      'Inside the psychology of understated luxury watches',
      '3 morning habits shared by top hospitality founders',
      'How private aviation actually calculates value per hour',
      'Why bespoke tailoring outlasts ten trend cycles',
      'The art of saying no to protect your calendar',
      'Minimalist penthouses: why empty space signals confidence',
      'How luxury brands engineer scarcity without shouting',
    ],
    hooks: [
      'True wealth never introduces itself—here is why.',
      'Loud logos fade. This quiet detail lasts decades.',
      'Most people confuse spending money with owning time.',
      'The rarest luxury in 2026 costs zero rupees.',
      'Stop chasing status symbols that scream for attention.',
    ],
    hashtags: ['#QuietLuxury', '#LuxuryMindset', '#TimelessStyle', '#MinimalistLiving', '#ElevatedLifestyle', '#OldMoneyAesthetic', '#LuxuryDaily', '#RefinedTaste'],
    ctas: ['Save this for your next milestone.', 'Follow for daily understated luxury perspectives.', 'Which detail stands out most to you? Comment below.'],
  },
  Motivation: {
    topics: [
      'The 2-minute rule that breaks procrastination immediately',
      'Why discipline beats motivation on rainy Tuesdays',
      'How to rebuild self-respect through kept micro-promises',
      'The silent cost of waiting for the perfect Monday',
      'One mental shift that stops overthinking at night',
      'Why your future self notices every skipped rep',
      'How to stay calm when everyone else panics',
      'The compounding power of 1% daily execution',
    ],
    hooks: [
      'No one is coming to push you—and that is your advantage.',
      'Motivation expires by noon. Do this instead.',
      'You are one boring habit away from a different year.',
      'Read this before you hit snooze tomorrow morning.',
      'Confidence is built in the quiet hours nobody applauds.',
    ],
    hashtags: ['#DailyDiscipline', '#MindsetShift', '#SelfMastery', '#ConsistencyWins', '#StoicMindset', '#FocusMode', '#GrowthHabits', '#KeepGoing'],
    ctas: ['Save this for the morning you feel unmotivated.', 'Comment "LOCKED IN" if you are showing up today.', 'Share this with one friend chasing a big goal.'],
  },
  'AI and Technology': {
    topics: [
      'How open-source AI agents automate boring workflows for free',
      'Why context engineering matters more than prompt tricks',
      '3 free browser tools that feel like paid software',
      'How local voice models run straight on everyday hardware',
      'What RAG actually means explained in 30 seconds',
      'The quiet shift from chatbots to autonomous digital teams',
      'How modern video compression shrinks 4K files effortlessly',
      '5 cybersecurity habits every smartphone user needs today',
    ],
    hooks: [
      'Stop paying for software that open-source already solved.',
      'This free AI workflow saves three hours every single week.',
      'Most people use AI like a search bar—here is the real unlock.',
      'In 30 seconds, you will understand how AI agents actually think.',
      'Your phone can already automate this without coding.',
    ],
    hashtags: ['#AITools', '#TechExplained', '#OpenSourceAI', '#FutureTech', '#AutomationTips', '#TechReels', '#DigitalWorkflow', '#LearnAI'],
    ctas: ['Save this tool breakdown before you forget it.', 'Follow for daily zero-budget AI & tech breakdowns.', 'Want the step-by-step checklist? Comment "AI".'],
  },
  'Business and Finance': {
    topics: [
      'The 50-30-20 budget rule adapted for fluctuating income',
      'Why cash flow beats paper profit for small businesses',
      '3 pricing mistakes that silently kill solo founders',
      'How compound interest works visually in 30 seconds',
      'Why high-margin micro-businesses beat bloated startups',
      'The hidden power of building an emergency runway first',
      'How smart brands turn one customer into five referrals',
      'Assets vs liabilities: the clearest rule you will hear today',
    ],
    hooks: [
      'Revenue makes headlines. Cash flow keeps the lights on.',
      'One pricing tweak can double your profit without extra work.',
      'Most beginners make this money mistake in year one.',
      'Here is the simplest wealth rule schools rarely explain clearly.',
      'Before spending your next bonus, check this 3-part filter.',
    ],
    hashtags: ['#SmartMoney', '#BusinessStrategy', '#PersonalFinance', '#CashFlow', '#FounderLessons', '#FinancialLiteracy', '#WealthHabits', '#SoloFounder'],
    ctas: ['Save this before your next financial decision.', 'Which lesson hit closest to home? Tell us below.', 'Follow for practical, hype-free business breakdowns.'],
  },
  'Facts and Knowledge': {
    topics: [
      'Why honey can remain edible for thousands of years',
      'How deep-sea cables carry almost all global internet traffic',
      'Why the sky shifts amber and crimson during sunset',
      'The fascinating physics behind why octopuses have three hearts',
      'How ancient Roman concrete actually heals small cracks',
      'Why airplanes fly in curved arcs instead of straight lines',
      'The real reason time feels faster as you get older',
      'How GPS satellites account for Einstein relativity daily',
    ],
    hooks: [
      'You use this every day, yet almost nobody knows how it works.',
      'This 2,000-year-old invention still baffles modern engineers.',
      'Here is a wild fact that will change how you look at the sky.',
      'Wait until you hear why this tiny detail matters globally.',
      'Most maps lie about this simple physics fact.',
    ],
    hashtags: ['#MindBlowingFacts', '#DidYouKnow', '#ScienceExplained', '#DailyKnowledge', '#CuriousMinds', '#WorldFacts', '#LearnOnReels', '#KnowledgeIsPower'],
    ctas: ['Save this fact to share at your next conversation.', 'Did you already know this? Yes or No below.', 'Follow for one verified curiosity every day.'],
  },
};

export function fingerprint(text) {
  return crypto.createHash('sha1').update(String(text).toLowerCase().trim().replace(/\s+/g, ' ')).digest('hex').slice(0, 12);
}

function pickNonRepeating(arr, usedSet, seedOffset = 0) {
  const unused = arr.filter((item) => !usedSet.has(fingerprint(item)));
  if (unused.length > 0) {
    return unused[Math.floor(Math.random() * unused.length)];
  }
  return arr[(seedOffset + Math.floor(Math.random() * arr.length)) % arr.length];
}

function buildQualityScore({ hook, scriptBody, caption, hashtags, cta, scenes }) {
  let score = 50;
  const notes = [];
  if (hook && hook.length >= 20 && hook.length <= 120) {
    score += 12;
  } else {
    notes.push('Keep the hook concise (20–120 chars) for faster 2-second retention.');
  }
  const wordCount = (scriptBody || '').split(/\s+/).filter(Boolean).length;
  if (wordCount >= 45 && wordCount <= 165) {
    score += 12;
  } else {
    notes.push(`Script length is ${wordCount} words; 45–165 words fits a punchy 20–55s Reel.`);
  }
  if (Array.isArray(scenes) && scenes.length >= 3) {
    score += 10;
  } else {
    notes.push('Add at least 3 distinct visual scenes for pacing.');
  }
  if (Array.isArray(hashtags) && hashtags.length >= 3 && hashtags.length <= 10) {
    score += 8;
  } else {
    notes.push('Use 3–10 focused hashtags rather than generic spam tags.');
  }
  if (cta && cta.length >= 10) {
    score += 8;
  } else {
    notes.push('Include a clear call to action (save, comment, or follow).');
  }
  if (caption && caption.length >= 30) {
    score = Math.min(100, score);
  } else {
    score = Math.max(0, score - 5);
    notes.push('Expand the caption with context to boost saves and dwell time.');
  }
  if (notes.length === 0) {
    notes.push('Passes hook pacing, length, scene count, hashtag hygiene, and CTA checks.');
  }
  return { score: Math.min(100, score), notes };
}

function localGenerateIdeas({ account, format = 'Educational', count = 5, existingFingerprints = [] }) {
  const lib = NICHE_LIBRARY[account.niche] || NICHE_LIBRARY['Facts and Knowledge'];
  const used = new Set(existingFingerprints);
  const ideas = [];

  for (let i = 0; i < count; i++) {
    const baseTopic = pickNonRepeating(lib.topics, used, i);
    const topic = used.has(fingerprint(baseTopic))
      ? `${baseTopic} (${format} edition #${Math.floor(10 + Math.random() * 89)})`
      : baseTopic;
    used.add(fingerprint(topic));
    const hook = lib.hooks[(i + Math.floor(Math.random() * lib.hooks.length)) % lib.hooks.length];
    const cta = lib.ctas[(i + Math.floor(Math.random() * lib.ctas.length)) % lib.ctas.length];

    ideas.push({
      id: `idea_${crypto.randomUUID().slice(0, 8)}`,
      accountId: account.id,
      topic,
      hook,
      format,
      angle: `${account.contentTone} · tailored for ${account.name}`,
      cta,
      status: 'new',
      engineSource: 'local_free',
      fingerprint: fingerprint(topic),
      createdAt: new Date().toISOString(),
    });
  }
  return { ideas, engineSource: 'local_free' };
}

function localGenerateFullReel({ account, topic, hook, format = 'Educational' }) {
  const lib = NICHE_LIBRARY[account.niche] || NICHE_LIBRARY['Facts and Knowledge'];
  const chosenTopic = topic || pickNonRepeating(lib.topics, new Set());
  const chosenHook = hook || lib.hooks[Math.floor(Math.random() * lib.hooks.length)];
  const chosenCta = lib.ctas[Math.floor(Math.random() * lib.ctas.length)];

  const sceneTemplates = {
    Educational: [
      { label: 'HOOK', durationSec: 4, narration: chosenHook, visualPrompt: 'Bold kinetic headline on dark obsidian canvas with subtle zoom-in', captionText: chosenHook },
      { label: 'PROBLEM', durationSec: 6, narration: `Most people overlook the core principle behind ${chosenTopic.toLowerCase()}.`, visualPrompt: 'Split contrast graphic fading smoothly with key metric highlight', captionText: 'The hidden mistake most people miss' },
      { label: 'INSIGHT', durationSec: 8, narration: `Here is the practical breakdown: start with one simple, repeatable framework instead of chasing complexity.`, visualPrompt: 'Three animated step markers sliding up in brand accent color', captionText: 'Step 1 -> Simplify · Step 2 -> Measure · Step 3 -> Repeat' },
      { label: 'PAYOFF', durationSec: 7, narration: `Once you apply this consistently, the results compound faster than guesswork ever could.`, visualPrompt: 'Minimal upward progress bar and clean summary callout card', captionText: 'Consistency compounds faster than intensity' },
      { label: 'CTA', durationSec: 5, narration: chosenCta, visualPrompt: `End card displaying ${account.username} watermark and save reminder`, captionText: `${chosenCta} · ${account.username}` },
    ],
    Listicles: [
      { label: 'HOOK', durationSec: 4, narration: chosenHook, visualPrompt: 'Numbered countdown badge pulsing onto vertical 9:16 stage', captionText: chosenHook },
      { label: 'POINT 1', durationSec: 6, narration: `Number one: focus on fundamentals tied directly to ${chosenTopic.toLowerCase()}.`, visualPrompt: 'Large "01" typographic anchor with accent underline', captionText: '01 · Master the core fundamental' },
      { label: 'POINT 2', durationSec: 6, narration: `Number two: remove friction so your smartest choice is also your easiest choice.`, visualPrompt: 'Large "02" anchor with sliding horizontal rule', captionText: '02 · Remove unnecessary friction' },
      { label: 'POINT 3', durationSec: 6, narration: `Number three: review what worked every week and cut everything noisy.`, visualPrompt: 'Large "03" anchor with clean check mark reveal', captionText: '03 · Audit weekly, cut the noise' },
      { label: 'CTA', durationSec: 5, narration: chosenCta, visualPrompt: `Branded outro frame for ${account.username}`, captionText: `${chosenCta} · ${account.username}` },
    ],
    Storytelling: [
      { label: 'HOOK', durationSec: 4, narration: chosenHook, visualPrompt: 'Moody spotlight fade revealing opening question', captionText: chosenHook },
      { label: 'SETUP', durationSec: 7, narration: `Picture someone starting from zero, trying to crack ${chosenTopic.toLowerCase()} with no shortcuts.`, visualPrompt: 'Slow vertical pan across editorial text frame', captionText: 'Starting from zero with zero shortcuts' },
      { label: 'TURN', durationSec: 8, narration: `Everything shifted the day they stopped chasing quick wins and committed to one deliberate move daily.`, visualPrompt: 'High-contrast accent transition revealing turning point quote', captionText: 'One deliberate shift changed everything' },
      { label: 'LESSON', durationSec: 6, narration: `Small disciplined choices rarely look dramatic in the moment, yet they shape the entire outcome.`, visualPrompt: 'Calm centered editorial typography card', captionText: 'Quiet decisions shape loud results' },
      { label: 'CTA', durationSec: 5, narration: chosenCta, visualPrompt: `Signature outro for ${account.username}`, captionText: chosenCta },
    ],
  };

  const scenes = (sceneTemplates[format] || sceneTemplates.Educational).map((s, idx) => ({
    id: `scene_${idx + 1}`,
    ...s,
  }));

  const scriptBody = scenes.map((s) => s.narration).join(' ');
  const hashtags = [...lib.hashtags].slice(0, 6);
  const caption = `${chosenHook}\n\nHere is a quick ${format.toLowerCase()} breakdown on: ${chosenTopic}.\n\n${chosenCta}\n\n${hashtags.join(' ')}`;

  const factChecks = [
    {
      id: 'fc_1',
      claim: `Core topic framing: "${chosenTopic}"`,
      status: 'needs_review',
      note: 'Generated locally without live web search. Verify any specific numbers, dates, or statistics against primary sources before approving.',
    },
    {
      id: 'fc_2',
      claim: 'No copyrighted audio/footage references embedded',
      status: 'verified',
      note: 'Uses original motion templates and royalty-free procedural/licensed assets only.',
    },
  ];

  const { score, notes } = buildQualityScore({
    hook: chosenHook,
    scriptBody,
    caption,
    hashtags,
    cta: chosenCta,
    scenes,
  });

  return {
    title: chosenTopic,
    format,
    hook: chosenHook,
    scriptBody,
    scenes,
    caption,
    hashtags,
    cta: chosenCta,
    factChecks,
    qualityScore: score,
    qualityNotes: notes,
    engineSource: 'local_free',
  };
}

async function callGeminiJSON(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.0-flash';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: {
        temperature: 0.85,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini API HTTP ${res.status}`);
  }
  const data = await res.json();
  const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!raw) throw new Error('Empty Gemini response');
  return JSON.parse(raw);
}

export async function generateIdeas({ account, format = 'Educational', count = 5, existingFingerprints = [] }) {
  if (process.env.GEMINI_API_KEY) {
    try {
      const prompt = `You are a viral Instagram Reels strategist for a faceless account.
Account: ${account.name} (${account.username})
Niche: ${account.niche}
Tone: ${account.contentTone}
Format: ${format}
Generate ${count} UNIQUE, non-repetitive Instagram Reel ideas in strict JSON format:
{ "ideas": [ { "topic": "...", "hook": "...", "angle": "...", "cta": "..." } ] }
Rules: No fake statistics, sharp 2-second hook, original phrasing, no emojis spam.`;
      const parsed = await callGeminiJSON(prompt);
      if (Array.isArray(parsed?.ideas) && parsed.ideas.length > 0) {
        const ideas = parsed.ideas.map((item) => ({
          id: `idea_${crypto.randomUUID().slice(0, 8)}`,
          accountId: account.id,
          topic: String(item.topic || 'Untitled Idea'),
          hook: String(item.hook || ''),
          format,
          angle: String(item.angle || account.contentTone),
          cta: String(item.cta || 'Save this for later.'),
          status: 'new',
          engineSource: 'gemini_free',
          fingerprint: fingerprint(item.topic || ''),
          createdAt: new Date().toISOString(),
        }));
        return { ideas, engineSource: 'gemini_free' };
      }
    } catch (err) {
      console.warn('[AI] Gemini ideas failed, falling back to Local Free Engine:', err.message);
    }
  }
  return localGenerateIdeas({ account, format, count, existingFingerprints });
}

export async function generateReelDraft({ account, topic, hook, format = 'Educational' }) {
  if (process.env.GEMINI_API_KEY) {
    try {
      const prompt = `Create one complete Instagram Reel package in strict JSON.
Account: ${account.name} (${account.username})
Niche: ${account.niche}
Tone: ${account.contentTone}
Format: ${format}
Topic: ${topic || 'Pick an original high-retention topic'}
Hook preference: ${hook || 'Write a punchy original hook'}
Return JSON exactly matching:
{
  "title": "...",
  "hook": "...",
  "scriptBody": "...",
  "scenes": [ { "label": "HOOK", "durationSec": 4, "narration": "...", "visualPrompt": "...", "captionText": "..." } ],
  "caption": "...",
  "hashtags": ["#tag1", "#tag2", "#tag3", "#tag4", "#tag5"],
  "cta": "...",
  "factChecks": [ { "claim": "...", "status": "needs_review", "note": "..." } ]
}
Include 4 to 5 concise scenes totaling 25-45 seconds. Never fabricate unverified statistics; mark factual claims needs_review.`;
      const parsed = await callGeminiJSON(prompt);
      if (parsed?.title && Array.isArray(parsed?.scenes) && parsed.scenes.length >= 2) {
        const scenes = parsed.scenes.map((s, idx) => ({
          id: `scene_${idx + 1}`,
          label: String(s.label || `SCENE ${idx + 1}`),
          durationSec: Math.max(2, Math.min(15, Number(s.durationSec) || 5)),
          narration: String(s.narration || ''),
          visualPrompt: String(s.visualPrompt || 'Minimal kinetic 9:16 visual'),
          captionText: String(s.captionText || s.narration || ''),
        }));
        const factChecks = (Array.isArray(parsed.factChecks) ? parsed.factChecks : []).map((f, i) => ({
          id: `fc_${i + 1}`,
          claim: String(f.claim || ''),
          status: ['verified', 'needs_review', 'flagged'].includes(f.status) ? f.status : 'needs_review',
          note: String(f.note || 'Verify before approving.'),
        }));
        const { score, notes } = buildQualityScore({
          hook: parsed.hook,
          scriptBody: parsed.scriptBody,
          caption: parsed.caption,
          hashtags: parsed.hashtags,
          cta: parsed.cta,
          scenes,
        });
        return {
          title: String(parsed.title),
          format,
          hook: String(parsed.hook || ''),
          scriptBody: String(parsed.scriptBody || scenes.map((s) => s.narration).join(' ')),
          scenes,
          caption: String(parsed.caption || ''),
          hashtags: Array.isArray(parsed.hashtags) ? parsed.hashtags.slice(0, 10).map(String) : [],
          cta: String(parsed.cta || 'Save this for later.'),
          factChecks,
          qualityScore: score,
          qualityNotes: notes,
          engineSource: 'gemini_free',
        };
      }
    } catch (err) {
      console.warn('[AI] Gemini draft failed, falling back to Local Free Engine:', err.message);
    }
  }
  return localGenerateFullReel({ account, topic, hook, format });
}

export { buildQualityScore };
