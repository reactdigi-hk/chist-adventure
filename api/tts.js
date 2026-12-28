// Vercel Serverless Free TTS Proxy — 支援地道廣東話 (yue) 與普通話 (zh-TW) 標準 MP3 音訊
// 解決 iPhone/iPad Safari、WhatsApp 內置瀏覽器與缺少本地語音包裝置無法朗讀的問題

async function fetchTtsMp3(text, tl) {
  const urls = [
    `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text)}`,
    `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=${encodeURIComponent(tl)}&q=${encodeURIComponent(text)}`
  ];
  for (const url of urls) {
    try {
      const resp = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
          Referer: 'https://translate.google.com/'
        }
      });
      if (resp.ok) {
        const ct = resp.headers.get('content-type') || '';
        const buf = Buffer.from(await resp.arrayBuffer());
        if (buf.length > 200 && (ct.includes('audio') || ct.includes('mpeg') || ct.includes('octet-stream'))) {
          return buf;
        }
      }
    } catch (e) {}
  }
  return null;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const rawText = String((req.query && req.query.text) || '').trim();
  const lang = String((req.query && req.query.lang) || 'zh-HK').trim();

  if (!rawText) {
    return res.status(400).json({ error: 'missing_text' });
  }

  const text = rawText.slice(0, 190);
  const candidates = lang === 'zh-HK'
    ? ['yue', 'zh-HK', 'zh-TW']
    : ['zh-TW', 'zh-CN'];

  for (const tl of candidates) {
    const mp3 = await fetchTtsMp3(text, tl);
    if (mp3) {
      res.setHeader('Content-Type', 'audio/mpeg');
      res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
      res.setHeader('X-TTS-Lang', tl);
      return res.status(200).send(mp3);
    }
  }

  return res.status(502).json({ error: 'tts_unavailable' });
};
