// Vercel Serverless Function: api/chat.js
// Fast, Vercel-timeout-safe AIUZBX Agent powered by GEMINI_API_KEY

const LANG_NAMES = {
  uz: 'Uzbek (Latin script)',
  ru: 'Russian',
  kk: 'Kazakh',
  tg: 'Tajik',
  en: 'English',
  ky: 'Kyrgyz',
  tk: 'Turkmen'
};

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
    const message = String(body.message || '').trim().slice(0, 1500);
    const lang = LANG_NAMES[body.lang] ? body.lang : 'uz';
    const rawHistory = Array.isArray(body.history) ? body.history.slice(-8) : [];

    if (!message) {
      return res.status(400).json({ error: 'Empty message' });
    }

    const systemPrompt = [
      'You are AIUZBX Agent, a smart, friendly, all-purpose AI assistant inside the AIUZBX web app.',
      'Never introduce yourself as Gemini or mention Google/Gemini unless the user asks.',
      `Reply naturally, concisely, and helpfully in ${LANG_NAMES[lang]} (or match the language the user wrote in).`,
      'You can help with anything: general questions, advice, scripts, study, business, coding, translations, and image/video prompts.',
      'ONLY if the user asks to create/generate an image or video (or asks for a prompt), append a ready-to-copy English prompt at the very end wrapped strictly like this:',
      '[PROMPT_IMAGE]your detailed English prompt here[/PROMPT_IMAGE]',
      'or for video:',
      '[PROMPT_VIDEO]your detailed English video prompt here[/PROMPT_VIDEO]',
      'Otherwise, do not include any [PROMPT_...] tag.'
    ].join('\n');

    const contents = [];
    for (const item of rawHistory) {
      if (!item || !item.text) continue;
      const txt = String(item.text).trim();
      if (!txt || txt.startsWith('⚠️')) continue;
      contents.push({
        role: item.role === 'user' ? 'user' : 'model',
        parts: [{ text: txt.slice(0, 1200) }]
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    const models = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-3.8-flash'];
    let lastError = 'AI request failed';

    for (const model of models) {
      const generationConfig = {
        maxOutputTokens: 1024
      };
      if (model === 'gemini-4-hydrogen') {
        generationConfig.thinkingConfig = { thinkingLevel: 'LOW' };
      }

      const payload = {
        systemInstruction: {
          parts: [{ text: systemPrompt }]
        },
        contents,
        generationConfig
      };

      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const controller = new AbortController();
      const tid = setTimeout(() => controller.abort(), 7500);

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
          lastError = `${model} HTTP ${response.status}: ${errTxt.slice(0, 140)}`;
          continue;
        }

        const data = await response.json();
        const parts = data?.candidates?.[0]?.content?.parts || [];
        const fullText = parts
          .filter((p) => p && !p.thought && typeof p.text === 'string')
          .map((p) => p.text)
          .join('')
          .trim();
        if (!fullText) continue;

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

        return res.status(200).json({ reply, prompt, cat, model });
      } catch (e) {
        clearTimeout(tid);
        lastError = `${model}: ${e && e.message ? e.message : 'timeout'}`;
      }
    }

    return res.status(502).json({ error: lastError });
  } catch (err) {
    return res.status(500).json({ error: String(err && err.message ? err.message : 'Server error') });
  }
};
