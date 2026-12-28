// Vercel Serverless Heroic Character Neural TTS API
// 主引擎：Microsoft Edge Neural Voices（支援香港廣東話男聲 zh-HK-WanLungNeural 及多款國語／普通話英雄男聲 + SSML 聲調與極速語速）
// 備援引擎：Google Translate TTS MP3（零失敗保底，確保任何網絡環境下都能發聲）

const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');

const VOICE_PROFILES = {
  // 廣東話（香港）— 以香港旗艦男聲 WanLungNeural 配合多組中史英雄低沉／剛猛／沉穩／爽朗聲調，並由活潑少年拍檔形成對比
  'zh-HK': {
    emperor:  { voice: 'zh-HK-WanLungNeural',  pitch: '-18Hz', label: '霸氣帝王低沉男聲' },
    warlord:  { voice: 'zh-HK-WanLungNeural',  pitch: '-13Hz', label: '雷霆霸王剛猛男聲' },
    sage:     { voice: 'zh-HK-WanLungNeural',  pitch: '-8Hz',  label: '儒雅宗師沉穩男聲' },
    general:  { voice: 'zh-HK-WanLungNeural',  pitch: '-3Hz',  label: '熱血名將英氣男聲' },
    leader:   { voice: 'zh-HK-WanLungNeural',  pitch: '+4Hz',  label: '機智領袖爽朗男聲' },
    narrator: { voice: 'zh-HK-WanLungNeural',  pitch: '-2Hz',  label: '中史英雄男聲旁白' },
    youth:    { voice: 'zh-HK-HiuMaanNeural',  pitch: '+4Hz',  label: '少年拍檔活潑聲' }
  },
  // 普通話／國語 — 4 位不同真人男聲配音員（雲揚帝王、雲健戰神、雲哲宗師/領袖、雲希少年）
  'zh-TW': {
    emperor:  { voice: 'zh-CN-YunyangNeural',  pitch: '-10Hz', label: '霸氣帝王低沉男聲' },
    warlord:  { voice: 'zh-CN-YunjianNeural',  pitch: '-8Hz',  label: '雷霆霸王剛猛男聲' },
    sage:     { voice: 'zh-TW-YunJheNeural',   pitch: '-10Hz', label: '儒雅宗師沉穩男聲' },
    general:  { voice: 'zh-CN-YunjianNeural',  pitch: '+2Hz',  label: '熱血名將英氣男聲' },
    leader:   { voice: 'zh-TW-YunJheNeural',   pitch: '+4Hz',  label: '機智領袖爽朗男聲' },
    narrator: { voice: 'zh-TW-YunJheNeural',   pitch: '+0Hz',  label: '中史英雄男聲旁白' },
    youth:    { voice: 'zh-CN-YunxiNeural',    pitch: '+8Hz',  label: '少年拍檔活潑男聲' }
  }
};

function escapeXml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeRate(rawRate) {
  const num = Number(rawRate);
  const clamped = Number.isFinite(num) ? Math.min(2.0, Math.max(0.75, num)) : 1.2;
  const pct = Math.round((clamped - 1) * 100);
  return {
    numeric: clamped,
    ssml: `${pct >= 0 ? '+' : ''}${pct}%`
  };
}

function resolveVoiceProfile(lang, voiceKey) {
  const langKey = lang === 'zh-HK' ? 'zh-HK' : 'zh-TW';
  const group = VOICE_PROFILES[langKey];
  const key = group[voiceKey] ? voiceKey : 'narrator';
  return { langKey, voiceKey: key, ...group[key] };
}

async function synthesizeEdgeMp3(text, profile, rateInfo) {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 5500,
    synthesisTimeoutMs: 8500
  });
  try {
    await tts.setMetadata(profile.voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), {
      rate: rateInfo.ssml,
      pitch: profile.pitch,
      volume: '+0%'
    });
    const chunks = [];
    const buf = await new Promise((resolve, reject) => {
      const guard = setTimeout(() => reject(new Error('edge_stream_timeout')), 9000);
      audioStream.on('data', (chunk) => chunks.push(chunk));
      audioStream.on('end', () => {
        clearTimeout(guard);
        resolve(Buffer.concat(chunks));
      });
      audioStream.on('close', () => {
        clearTimeout(guard);
        resolve(Buffer.concat(chunks));
      });
      audioStream.on('error', (err) => {
        clearTimeout(guard);
        reject(err);
      });
    });
    if (buf && buf.length > 300) return buf;
    return null;
  } catch (e) {
    return null;
  } finally {
    try { tts.close(); } catch (e) {}
  }
}

async function fetchGoogleFallbackMp3(text, langKey) {
  const candidates = langKey === 'zh-HK' ? ['yue', 'zh-HK', 'zh-TW'] : ['zh-TW', 'zh-CN'];
  for (const tl of candidates) {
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
            return { buf, tl };
          }
        }
      } catch (e) {}
    }
  }
  return null;
}

async function handler(req, res) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'method_not_allowed' });
  }

  const rawText = String((req.query && req.query.text) || '').trim();
  const lang = String((req.query && req.query.lang) || 'zh-HK').trim();
  const voiceKey = String((req.query && req.query.voice) || 'narrator').trim();
  const rateInfo = normalizeRate(req.query && req.query.rate);

  if (!rawText) {
    return res.status(400).json({ error: 'missing_text' });
  }

  const text = rawText.slice(0, 220);
  const profile = resolveVoiceProfile(lang, voiceKey);

  // 1. Primary: Microsoft Edge Neural Male Hero Voices (with native SSML pitch & speed)
  const edgeMp3 = await synthesizeEdgeMp3(text, profile, rateInfo);
  if (edgeMp3) {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    res.setHeader('X-TTS-Engine', 'edge');
    res.setHeader('X-TTS-Voice', profile.voice);
    res.setHeader('X-TTS-Profile', profile.voiceKey);
    res.setHeader('X-TTS-Rate', rateInfo.ssml);
    return res.status(200).send(edgeMp3);
  }

  // 2. Fallback: Google Translate TTS MP3
  const fallback = await fetchGoogleFallbackMp3(text.slice(0, 190), profile.langKey);
  if (fallback) {
    res.setHeader('Content-Type', 'audio/mpeg');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400');
    res.setHeader('X-TTS-Engine', 'google');
    res.setHeader('X-TTS-Voice', fallback.tl);
    res.setHeader('X-TTS-Profile', profile.voiceKey);
    return res.status(200).send(fallback.buf);
  }

  return res.status(502).json({ error: 'tts_unavailable' });
}

handler.VOICE_PROFILES = VOICE_PROFILES;
handler.resolveVoiceProfile = resolveVoiceProfile;
handler.normalizeRate = normalizeRate;

module.exports = handler;
