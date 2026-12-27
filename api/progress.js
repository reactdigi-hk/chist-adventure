const crypto = require('crypto');

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    ''
  ).trim();
  return { url, key, enabled: Boolean(url && key) };
}

function normalizeCode(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 32);
}

function hashPin(pin) {
  const clean = String(pin || '').trim();
  if (!clean) return null;
  return crypto.createHash('sha256').update(`chist-pin-v1:${clean}`).digest('hex');
}

async function supabaseFetch(cfg, path, options = {}) {
  const headers = {
    apikey: cfg.key,
    Authorization: `Bearer ${cfg.key}`,
    'Content-Type': 'application/json',
    ...(options.headers || {})
  };
  const resp = await fetch(`${cfg.url}/rest/v1/${path}`, {
    ...options,
    headers
  });
  const text = await resp.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch (e) {
    json = { raw: text };
  }
  return { ok: resp.ok, status: resp.status, data: json };
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); } catch (e) { return {}; }
  }
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', (chunk) => { raw += chunk; });
    req.on('end', () => {
      try { resolve(raw ? JSON.parse(raw) : {}); } catch (e) { resolve({}); }
    });
    req.on('error', () => resolve({}));
  });
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  const cfg = getSupabaseConfig();
  if (!cfg.enabled) {
    return res.status(503).json({
      error: 'cloud_not_configured',
      message: '尚未在 Vercel 設定 SUPABASE_URL 與 SUPABASE_ANON_KEY，目前以本機模式運行。'
    });
  }

  try {
    if (req.method === 'GET') {
      const action = req.query && req.query.action;

      // Leaderboard / Parent overview
      if (action === 'leaderboard') {
        const result = await supabaseFetch(
          cfg,
          'study_profiles?select=code,display_name,xp,stars,wrong_count,updated_at&order=xp.desc,updated_at.desc&limit=25'
        );
        if (!result.ok) {
          return res.status(result.status).json({
            error: 'supabase_error',
            detail: result.data
          });
        }
        return res.status(200).json({ profiles: result.data || [] });
      }

      const code = normalizeCode(req.query && req.query.code);
      if (!code) {
        return res.status(400).json({ error: 'missing_code', message: '請提供學習代號' });
      }
      const pinHash = hashPin(req.query && req.query.pin);

      const result = await supabaseFetch(
        cfg,
        `study_profiles?code=eq.${encodeURIComponent(code)}&select=code,display_name,pin_hash,state_json,xp,stars,wrong_count,updated_at&limit=1`
      );
      if (!result.ok) {
        return res.status(result.status).json({ error: 'supabase_error', detail: result.data });
      }
      const row = Array.isArray(result.data) ? result.data[0] : null;
      if (!row) {
        return res.status(200).json({ found: false, code });
      }
      if (row.pin_hash && row.pin_hash !== pinHash) {
        return res.status(403).json({
          error: 'invalid_pin',
          requiresPin: true,
          message: '此學習代號設有 4 位數密碼，請輸入正確密碼。'
        });
      }
      return res.status(200).json({
        found: true,
        profile: {
          code: row.code,
          displayName: row.display_name,
          hasPin: Boolean(row.pin_hash),
          state: row.state_json || {},
          xp: row.xp || 0,
          stars: row.stars || 0,
          wrongCount: row.wrong_count || 0,
          updatedAt: row.updated_at
        }
      });
    }

    if (req.method === 'POST') {
      const body = await readBody(req);
      const code = normalizeCode(body.code);
      if (!code) {
        return res.status(400).json({ error: 'missing_code', message: '請提供學習代號' });
      }
      const displayName = String(body.displayName || code).trim().slice(0, 32) || code;
      const pinHash = hashPin(body.pin);
      const stateObj = body.state && typeof body.state === 'object' ? body.state : {};

      // Check if profile exists & verify PIN if set
      const existing = await supabaseFetch(
        cfg,
        `study_profiles?code=eq.${encodeURIComponent(code)}&select=code,pin_hash&limit=1`
      );
      if (!existing.ok) {
        return res.status(existing.status).json({ error: 'supabase_error', detail: existing.data });
      }
      const row = Array.isArray(existing.data) ? existing.data[0] : null;
      if (row && row.pin_hash && row.pin_hash !== pinHash) {
        return res.status(403).json({
          error: 'invalid_pin',
          requiresPin: true,
          message: '密碼不正確，無法覆蓋此學習代號的雲端進度。'
        });
      }

      const stageStars = stateObj.stageStars || {};
      const stars = Object.values(stageStars).reduce((a, b) => a + (Number(b) || 0), 0);
      const wrongBank = stateObj.wrongBank || {};
      const wrongCount = Object.values(wrongBank).filter(v => v && !v.mastered).length;
      const xp = Number(stateObj.xp) || 0;

      const payload = {
        code,
        display_name: displayName,
        pin_hash: row ? row.pin_hash : pinHash,
        state_json: stateObj,
        xp,
        stars,
        wrong_count: wrongCount,
        updated_at: new Date().toISOString()
      };

      const upsert = await supabaseFetch(cfg, 'study_profiles?on_conflict=code', {
        method: 'POST',
        headers: {
          Prefer: 'resolution=merge-duplicates,return=representation'
        },
        body: JSON.stringify(payload)
      });

      if (!upsert.ok) {
        return res.status(upsert.status).json({ error: 'supabase_error', detail: upsert.data });
      }
      return res.status(200).json({
        saved: true,
        code,
        displayName,
        updatedAt: payload.updated_at
      });
    }

    return res.status(405).json({ error: 'method_not_allowed' });
  } catch (err) {
    return res.status(500).json({ error: 'internal_error', message: err.message });
  }
};
