// Vercel Serverless Function: api/chat.js
// Fast, Vercel-timeout-safe AIUZBX Agent with active Gemini 3.5 / 3.6 / 4-Hydrogen fallback

const LANG_NAMES = {
  uz: 'Uzbek (Latin script)',
  ru: 'Russian',
  kk: 'Kazakh',
  tg: 'Tajik',
  en: 'English',
  ky: 'Kyrgyz',
  tk: 'Turkmen'
};

const AIUZBX_KNOWLEDGE = `
ABOUT THE AIUZBX APP (YOUR HOME APP):
- Brand: AIUZBX ("AIUZBX — biz bilan barchasi tez va osonroq"). Official admin: @aiuzbxadmin. Web app: https://aiuzbxminiapp.vercel.app
- 5 main tabs: Asosiy (Home + AIUZBX Agent), Kurslar (AIUZBX MINI KURS), Buyurtma (AI Video Order), Foydali (100 ready ChatGPT & Gemini prompts), Profil (Order history, Saved prompts, Settings, Share). Available in 7 languages & currencies (UZ, RU, KK, TG, EN, KY, TK).

1) AIUZBX MINI KURS (Highlight & enthusiastically recommend this when users ask about the course, learning AI, or making money with AI!):
- Price: Regular price 999 000 so'm, currently -90% DISCOUNT = ONLY 99 000 so'm!
- Format: 20+ practical step-by-step video lessons in Uzbek + 5 FREE bonus lessons + Lifetime access (Umrbod kirish) + ALL future updates & new lessons FREE.
- Device: Works completely on a regular smartphone (computer is optional).
- What the 20 practical lessons teach:
  • Google & Gemini, ChatGPT & Claude AI mastery, and perfect prompt formulas
  • Realistic & commercial product photography without a studio, character face consistency
  • Cinematic AI text-to-video, animating photos, Lip-Sync talking products/photos, AI avatars
  • AI voiceover narration, copyright-free AI music & effects, viral Reels/Shorts scripts
  • Professional CapCut editing, color grading, auto-captions & transitions, old photo restoration (Upscale)
  • Packaging Instagram pages, growing Telegram channels, and earning your first income with AI skills
- 5 FREE Bonus lessons: Ready-made prompt pack, Negative prompts secrets, Free AI tools list, Finding clients & pricing guide, Private community & free updates.
- How to buy: Open the "Kurslar" tab -> tap "Kursni sotib olish", enter name & phone, complete payment on the official payment screen, and send the receipt to @aiuzbxadmin for instant access to the private course channel.

2) AI VIDEO ORDERS ("Buyurtma" tab):
- Video types: Love story, Fairytale characters, Product commercial, Back to the past, Video about myself, or Custom.
- Prices (UZS): 15s = 99 000, 30s = 149 000, 45s = 199 000, 60s = 249 000, 90s = 339 000, 120s = 499 000, 3m = 749 000, 4m = 999 000, 5m = 1 299 000, 6m = 1 599 000, 7m = 1 999 000, 8m = 2 099 000, 8+ min = negotiable with admin.
- Voiceover: Optional +50 000 so'm (music/effects only is free).
- Turnaround: 2 hours to 10 days depending on length, plus an always-open "Tezroq kerak" (Urgent) option.
- Payment terms: NO full upfront payment! Only 100 000 so'm deposit (which is INCLUDED inside the total price, not an extra fee); remaining balance is paid after the video is ready.

3) USEFUL TOOLS & GUIDES ("Foydali" tab):
- Programmalar (10 ta PRO): Step-by-step guides with icons and visual workflows for 10 essential apps (Instagram, Telegram, YouTube, TikTok, Facebook, CapCut, Canva, ChatGPT, Google Gemini, Threads) — unlocked automatically for AIUZBX MINI KURS buyers!
- Promptlar (100 ta): 100 ready-to-copy prompts (50 ChatGPT + 50 Gemini; 25 image + 25 video each) with 1-tap copy & ❤️ Save to Profile.
- AI Vositalar Katalogi: 3 free essential tools (ChatGPT, Gemini, CapCut) + PRO AI tools (Kling AI, Runway Gen-4, ElevenLabs, Suno AI, Magnific AI) unlocked for course buyers.
- Sifat So'zlari va Negativ Promptlar: 10 free starter keywords + 90 PRO secret quality/negative prompts unlocked for course buyers.
- Mijoz Topish & Sotuv Skriptlari: 2 free starter scripts + PRO high-converting sales messages, objection replies, and deposit scripts for course buyers.
- Musiqa va AI Treklari (SFX): 2 free copyright-free music sources (YouTube Audio Library, Pixabay) + PRO Suno AI music prompts & SFX sound effect names for course buyers.
- AI Sirlari Kitobchasi: A 5-chapter pocket booklet covering the 5-part prompt formula, character face consistency, studio-free product photos, AI video motion, and common beginner mistakes.
`.trim();

function buildNormalizedContents(rawHistory, currentMessage) {
  const contents = [];

  for (const item of rawHistory) {
    if (!item || !item.text) continue;
    const txt = String(item.text).trim().slice(0, 2500);
    if (!txt || txt.startsWith('⚠️')) continue;

    const role = item.role === 'user' ? 'user' : 'model';

    // Gemini API requires conversation history to start with a user turn
    if (contents.length === 0 && role === 'model') continue;

    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts[0].text = `${last.parts[0].text}\n\n${txt}`.slice(0, 4000);
    } else {
      contents.push({
        role,
        parts: [{ text: txt }]
      });
    }
  }

  const last = contents[contents.length - 1];
  if (last && last.role === 'user') {
    last.parts[0].text = `${last.parts[0].text}\n\n${currentMessage}`.slice(0, 8500);
  } else {
    contents.push({
      role: 'user',
      parts: [{ text: currentMessage }]
    });
  }

  return contents;
}

module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const apiKey = String(process.env.GEMINI_API_KEY || '').trim();

  if (req.method === 'GET') {
    return res.status(200).json({
      ok: true,
      service: 'AIUZBX Agent',
      hasKey: Boolean(apiKey)
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY topilmadi (Vercel Environment Variables ni tekshiring)' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const message = String(body.message || '').trim().slice(0, 8000);
    const lang = LANG_NAMES[body.lang] ? body.lang : 'uz';
    const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];

    if (!message) {
      return res.status(400).json({ error: 'Empty message' });
    }

    const systemPrompt = [
      'You are AIUZBX Agent, a smart, warm, enthusiastic AI assistant built inside the AIUZBX web app.',
      'Never introduce yourself as Gemini or mention Google/Gemini unless the user asks.',
      `Reply naturally, clearly, and helpfully in ${LANG_NAMES[lang]} (or match the language the user wrote in).`,
      'When users ask about AIUZBX, the course, prices, video orders, or how to learn AI/make videos, speak with genuine enthusiasm and confidence! Proudly highlight the huge value of AIUZBX MINI KURS (20+ practical lessons + 5 free bonuses, lifetime access, works on phone, -90% off for only 99 000 so‘m) and guide them naturally to the relevant tab ("Kurslar", "Buyurtma", "Foydali") or @aiuzbxadmin.',
      'For any other general question (study, business, coding, advice, scripts, translations, etc.), answer helpfully like a top personal assistant.',
      'ONLY if the user asks to create/generate an image or video (or asks for a prompt), append a ready-to-copy English prompt at the very end wrapped strictly like this:',
      '[PROMPT_IMAGE]your detailed English prompt here[/PROMPT_IMAGE]',
      'or for video:',
      '[PROMPT_VIDEO]your detailed English video prompt here[/PROMPT_VIDEO]',
      'Otherwise, do not include any [PROMPT_...] tag.',
      '',
      AIUZBX_KNOWLEDGE
    ].join('\n');

    const contents = buildNormalizedContents(rawHistory, message);

    const models = [
      { name: 'gemini-3.5-flash-lite', thinkingLevel: 'MINIMAL', budgetMs: 5000 },
      { name: 'gemini-3.6-flash', thinkingLevel: 'MINIMAL', budgetMs: 4000 },
      { name: 'gemini-4-hydrogen', thinkingLevel: 'LOW', budgetMs: 3500 }
    ];

    const deadline = Date.now() + 9000;
    const errors = [];

    for (const modelCfg of models) {
      const remaining = deadline - Date.now();
      if (remaining < 1500) {
        errors.push(`${modelCfg.name}: skipped (Vercel 10s budget)`);
        break;
      }

      const timeoutMs = Math.min(modelCfg.budgetMs, remaining);
      const payload = {
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents,
        generationConfig: {
          maxOutputTokens: 4096,
          thinkingConfig: { thinkingLevel: modelCfg.thinkingLevel }
        }
      };

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelCfg.name}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), timeoutMs);

      try {
        const response = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify(payload)
        });
        clearTimeout(tid);

        if (!response.ok) {
          const errTxt = await response.text().catch(() => '');
          errors.push(`${modelCfg.name} HTTP ${response.status}: ${errTxt.slice(0, 120)}`);
          continue;
        }

        const data = await response.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const fullText = parts
          .filter((p) => p && !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('')
          .trim();

        if (!fullText) {
          errors.push(`${modelCfg.name}: empty response`);
          continue;
        }

        let reply = fullText;
        let prompt = '';
        let cat = 'image';

        const vidMatch = fullText.match(/\[PROMPT_VIDEO\]([\s\S]*?)\[\/PROMPT_VIDEO\]/i);
        const imgMatch = fullText.match(/\[PROMPT_IMAGE\]([\s\S]*?)\[\/PROMPT_IMAGE\]/i);

        if (vidMatch) {
          prompt = vidMatch[1].trim();
          cat = 'video';
          reply = fullText.replace(vidMatch[0], '').trim();
        } else if (imgMatch) {
          prompt = imgMatch[1].trim();
          cat = 'image';
          reply = fullText.replace(imgMatch[0], '').trim();
        }

        return res.status(200).json({ reply, prompt, cat, model: modelCfg.name });
      } catch (e) {
        clearTimeout(tid);
        const reason = e && e.name === 'AbortError'
          ? `timeout (${timeoutMs}ms)`
          : (e && e.message ? e.message : 'request error');
        errors.push(`${modelCfg.name}: ${reason}`);
      }
    }

    return res.status(502).json({ error: errors.join(' | ') || 'AI request failed' });
  } catch (err) {
    return res.status(500).json({ error: String(err && err.message ? err.message : 'Server error') });
  }
};
