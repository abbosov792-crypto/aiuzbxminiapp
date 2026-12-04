module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(200).send('AIUZBX Bot ishlayapti!');
  }

  try {
    const token = process.env.BOT_TOKEN;
    const message = req.body && req.body.message;
    const chatId = message && message.chat && message.chat.id;
    const text = ((message && message.text) || '').trim();

    if (token && chatId && text.startsWith('/start')) {
      const welcomeText =
        '🚀 <b>Salom! AIUZBX Mini App’ga xush kelibsiz!</b>\n\n' +
        'Bir ilovada barcha AI imkoniyatlari:\n' +
        '• 🎬 Maxsus AI videolarga buyurtma berish\n' +
        '• 🎓 0 dan natijagacha amaliy AI Mini Kurs\n' +
        '• ✨ ChatGPT va Gemini uchun 100 ta tayyor prompt\n\n' +
        '👇 Pastdagi tugma orqali ilovani oching va barchasini o‘zingiz sinab ko‘ring!\n' +
        '<i>(Kurs to‘lovi chekini ham shu chatga yuborishingiz mumkin.)</i>';

      await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: chatId,
          text: welcomeText,
          parse_mode: 'HTML',
        }),
      });
    }
  } catch (err) {
    console.error('Bot xatoligi:', err);
  }

  return res.status(200).json({ ok: true });
};
