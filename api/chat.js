// Vercel Serverless Function: api/chat.js
// Powers AIUZBX Agent (all-purpose AI assistant) using process.env.GEMINI_API_KEY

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
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not configured in Vercel' });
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
      'You are AIUZBX Agent, an intelligent, friendly, all-purpose AI assistant inside the AIUZBX web app.',
      'Never introduce yourself as Gemini or mention Google/Gemini unless the user specifically asks about Google Gemini.',
      `Always reply naturally, clearly, and helpfully in ${LANG_NAMES[lang]} (or match the language the user writes in).`,
      'You can help with ANYTHING: answering general questions, giving advice, writing texts/scripts/Reels ideas, translating, studying, coding, business ideas, and creating image or video prompts.',
      'Return ONLY valid JSON with this exact schema:',
      '{',
      '  "reply": "Your clear, helpful response in the user language (use line breaks for readability).",',
      '  "prompt": "Optional: ONLY if the user asked to create/generate an image or video (or asked for a prompt), put a rich, ready-to-copy English prompt (25-55 words) here. Otherwise return an empty string \\"\\".",',
      '  "cat": "video" if the optional prompt is for video, otherwise "image"',
      '}'
    ].join('\n');

    const contents = [];
    for (const item of rawHistory) {
      if (!item || !item.text) continue;
      contents.push({
        role: item.role === 'user' ? 'user' : 'model',
        parts: [{ text: String(item.text).slice(0, 1200) }]
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: message }]
    });

    const payload = {
      system_instruction: {
        parts: [{ text: systemPrompt }]
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 1024,
        responseMimeType: 'application/json'
      }
    };

    const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
    let lastError = 'AI request failed';

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        lastError = `HTTP ${response.status}`;
        continue;
      }

      const data = await response.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
      if (!rawText) continue;

      const cleaned = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch (_) {
        parsed = { reply: rawText.trim(), prompt: '', cat: 'image' };
      }

      return res.status(200).json({
        reply: String(parsed.reply || rawText || '').trim(),
        prompt: String(parsed.prompt || '').trim(),
        cat: parsed.cat === 'video' ? 'video' : 'image'
      });
    }

    return res.status(502).json({ error: lastError });
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
};
