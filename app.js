// 中史大冒險 — 互動遊戲引擎 ＋ Supabase 雲端同步客戶端

const STORAGE_KEY = 'chist_adventure_v2';
const CLOUD_CREDS_KEY = 'chist_cloud_profile_v1';
const THEME_KEY = 'chist_theme_v1';

const defaultState = () => ({
  xp: 0,
  soundOn: true,
  checkedDays: {},
  guidedDone: {},
  stageStars: {},
  stageBest: {},
  flashStatus: {},
  wrongBank: {},
  gamesWon: {},
  maxCombo: 0,
  bossBest: 0,
  badges: {}
});

let state = loadState();
let cloudCreds = loadCloudCreds(); // { code, displayName, pin } | null
let cloudStatus = { checked: false, enabled: false, syncing: false, lastSyncedAt: null, error: null };
let syncTimer = null;

let currentTab = 'map';
let guideStageId = 1;
let guideStepIdx = 0;
let maskKeywords = false;
let guideCheckAnswered = {};

let fcStageFilter = 'all';
let fcOnlyUnmastered = false;
let fcQueue = [];
let fcIdx = 0;
let fcFlipped = false;

let quizSession = null;
let gameView = 'menu';
let matchSession = null;
let timelineSession = null;

let cloudModalOpen = false;
let cloudModalTab = 'account'; // 'account' | 'leaderboard'
let leaderboardCache = null;
let leaderboardLoading = false;

// =========================================================================
// 1. PERSISTENCE, THEME & AUDIO
// =========================================================================

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    return { ...defaultState(), ...JSON.parse(raw) };
  } catch (e) {
    return defaultState();
  }
}

function loadCloudCreds() {
  try {
    const raw = localStorage.getItem(CLOUD_CREDS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function saveCloudCreds(creds) {
  cloudCreds = creds;
  try {
    if (creds) localStorage.setItem(CLOUD_CREDS_KEY, JSON.stringify(creds));
    else localStorage.removeItem(CLOUD_CREDS_KEY);
  } catch (e) {}
}

function saveState(skipCloudSync = false) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {}
  checkBadges();
  updateHud();
  if (!skipCloudSync && cloudStatus.enabled && cloudCreds && cloudCreds.code) {
    scheduleCloudSync();
  }
}

function initTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') document.documentElement.classList.add('dark');
    else document.documentElement.classList.remove('dark');
  } catch (e) {}
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle('dark');
  try { localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light'); } catch (e) {}
  updateHud();
}

let audioCtx = null;
function playTone(type) {
  if (!state.soundOn) return;
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audioCtx) audioCtx = new AudioContext();
    const now = audioCtx.currentTime;
    if (type === 'win') {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine';
        o.connect(g);
        g.connect(audioCtx.destination);
        o.frequency.setValueAtTime(f, now + idx * 0.08);
        g.gain.setValueAtTime(0.07, now + idx * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
        o.start(now + idx * 0.08);
        o.stop(now + idx * 0.08 + 0.24);
      });
      return;
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    if (type === 'good') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now);
      osc.frequency.exponentialRampToValueAtTime(783.99, now + 0.12);
    } else {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.linearRampToValueAtTime(175, now + 0.18);
    }
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.start(now);
    osc.stop(now + 0.24);
  } catch (e) {}
}

function toggleSound() {
  state.soundOn = !state.soundOn;
  saveState();
  if (state.soundOn) playTone('good');
}

// =========================================================================
// 2. CLOUD SYNC (VERCEL SERVERLESS API -> SUPABASE FREE TIER)
// =========================================================================

async function initCloud() {
  try {
    const resp = await fetch('/api/health');
    if (resp.ok) {
      const data = await resp.json();
      cloudStatus.enabled = Boolean(data.cloudEnabled);
    }
  } catch (e) {
    cloudStatus.enabled = false;
  }
  cloudStatus.checked = true;

  // Auto-load ?code=xxx share link if present
  const params = new URLSearchParams(window.location.search);
  const urlCode = (params.get('code') || '').trim();
  if (urlCode && cloudStatus.enabled) {
    const existingPin = (cloudCreds && cloudCreds.code === urlCode.toLowerCase()) ? cloudCreds.pin : '';
    await connectCloudProfile(urlCode, urlCode, existingPin, true);
  } else if (cloudStatus.enabled && cloudCreds && cloudCreds.code) {
    await pullCloudProfile(cloudCreds.code, cloudCreds.pin, true);
  }
  updateHud();
}

function scheduleCloudSync() {
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    pushCloudProfile(true);
  }, 1100);
}

async function pullCloudProfile(code, pin = '', silent = false) {
  cloudStatus.syncing = true;
  cloudStatus.error = null;
  updateHud();
  try {
    const qs = new URLSearchParams({ code });
    if (pin) qs.set('pin', pin);
    const resp = await fetch(`/api/progress?${qs.toString()}`);
    const data = await resp.json();
    if (!resp.ok) {
      cloudStatus.error = data.message || '雲端載入失敗';
      if (!silent) showToast(cloudStatus.error, 'error');
      return { ok: false, data };
    }
    if (data.found && data.profile) {
      state = { ...defaultState(), ...(data.profile.state || {}) };
      saveCloudCreds({
        code: data.profile.code,
        displayName: data.profile.displayName || data.profile.code,
        pin: pin || ''
      });
      cloudStatus.lastSyncedAt = data.profile.updatedAt || new Date().toISOString();
      saveState(true);
      rebuildFlashcardQueue();
      render();
      if (!silent) showToast(`☁️ 已載入「${cloudCreds.displayName}」的雲端進度！`, 'success');
      return { ok: true, found: true };
    }
    return { ok: true, found: false };
  } catch (e) {
    cloudStatus.error = '網絡連線異常';
    if (!silent) showToast('無法連線至雲端，已保留本機進度', 'error');
    return { ok: false };
  } finally {
    cloudStatus.syncing = false;
    updateHud();
  }
}

async function pushCloudProfile(silent = false) {
  if (!cloudStatus.enabled || !cloudCreds || !cloudCreds.code) return false;
  cloudStatus.syncing = true;
  cloudStatus.error = null;
  updateHud();
  try {
    const resp = await fetch('/api/progress', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        code: cloudCreds.code,
        displayName: cloudCreds.displayName || cloudCreds.code,
        pin: cloudCreds.pin || '',
        state
      })
    });
    const data = await resp.json();
    if (!resp.ok) {
      cloudStatus.error = data.message || '同步失敗';
      if (!silent) showToast(cloudStatus.error, 'error');
      return false;
    }
    cloudStatus.lastSyncedAt = data.updatedAt || new Date().toISOString();
    if (!silent) showToast('☁️ 學習進度已成功同步至 Supabase 雲端！', 'success');
    return true;
  } catch (e) {
    cloudStatus.error = '同步失敗（網絡異常）';
    if (!silent) showToast('雲端同步暫時失敗，本機進度仍已安全儲存', 'error');
    return false;
  } finally {
    cloudStatus.syncing = false;
    updateHud();
    if (cloudModalOpen) renderModal();
  }
}

async function connectCloudProfile(rawCode, rawName, rawPin, silent = false) {
  const code = String(rawCode || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (!code) {
    showToast('請輸入學習代號（例如：ming 或 小明）', 'error');
    return;
  }
  const displayName = String(rawName || code).trim() || code;
  const pin = String(rawPin || '').trim();

  const pullRes = await pullCloudProfile(code, pin, true);
  if (!pullRes.ok) {
    if (pullRes.data && pullRes.data.requiresPin && silent) {
      openCloudModal();
    }
    if (!silent) showToast((pullRes.data && pullRes.data.message) || '雲端登入失敗', 'error');
    return;
  }
  if (pullRes.found) {
    if (!silent) showToast(`☁️ 歡迎回來，${cloudCreds.displayName}！已同步雲端進度`, 'success');
  } else {
    saveCloudCreds({ code, displayName, pin });
    const pushed = await pushCloudProfile(true);
    if (pushed && !silent) {
      showToast(`☁️ 已為「${displayName}」建立雲端學習檔案！`, 'success');
    }
  }
  updateHud();
  if (cloudModalOpen) renderModal();
}

async function fetchLeaderboard() {
  if (!cloudStatus.enabled) return;
  leaderboardLoading = true;
  renderModal();
  try {
    const resp = await fetch('/api/progress?action=leaderboard');
    const data = await resp.json();
    if (resp.ok) leaderboardCache = data.profiles || [];
  } catch (e) {
    leaderboardCache = [];
  } finally {
    leaderboardLoading = false;
    renderModal();
  }
}

function openCloudModal() {
  cloudModalOpen = true;
  cloudModalTab = 'account';
  renderModal();
}

function closeCloudModal() {
  cloudModalOpen = false;
  renderModal();
}

function switchCloudModalTab(tab) {
  cloudModalTab = tab;
  if (tab === 'leaderboard') fetchLeaderboard();
  else renderModal();
}

function submitCloudForm(e) {
  e.preventDefault();
  const code = document.getElementById('cloud-code-input').value;
  const name = document.getElementById('cloud-name-input').value;
  const pin = document.getElementById('cloud-pin-input').value;
  connectCloudProfile(code, name, pin, false);
}

function logoutCloudProfile() {
  saveCloudCreds(null);
  cloudStatus.lastSyncedAt = null;
  showToast('已登出雲端代號，切換回本機模式', 'primary');
  updateHud();
  renderModal();
}

function copyShareUrl() {
  const base = `${window.location.origin}${window.location.pathname}`;
  const url = cloudCreds && cloudCreds.code
    ? `${base}?code=${encodeURIComponent(cloudCreds.code)}`
    : base;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => showToast('已複製分享網址！', 'success'));
  } else {
    prompt('請複製以下分享網址：', url);
  }
}

function renderModal() {
  const root = document.getElementById('modal-root');
  if (!cloudModalOpen) {
    root.innerHTML = '';
    return;
  }

  const syncTimeStr = cloudStatus.lastSyncedAt
    ? new Date(cloudStatus.lastSyncedAt).toLocaleString('zh-HK', { hour12: false })
    : '尚未同步';

  root.innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this) closeCloudModal()">
      <div class="modal-panel stack-md animate-pop" role="dialog" aria-modal="true" aria-label="雲端進度同步與家長檢視">
        <div class="row-between">
          <div>
            <div class="text-xs font-bold text-primary">Supabase 免費雲端資料庫</div>
            <h2 class="text-lg font-extrabold" style="margin:2px 0 0;">☁️ 跨裝置同步與學習進度</h2>
          </div>
          <button onclick="closeCloudModal()" class="btn btn-sm btn-subtle">✕ 關閉</button>
        </div>

        <div class="row-wrap">
          <button onclick="switchCloudModalTab('account')" class="btn btn-sm ${cloudModalTab === 'account' ? 'btn-primary' : 'btn-subtle'}">👤 學習代號同步</button>
          <button onclick="switchCloudModalTab('leaderboard')" class="btn btn-sm ${cloudModalTab === 'leaderboard' ? 'btn-primary' : 'btn-subtle'}">🏆 龍虎榜／家長檢視</button>
          <button onclick="copyShareUrl()" class="btn btn-sm btn-subtle" style="margin-left:auto;">🔗 複製分享網址</button>
        </div>

        ${!cloudStatus.enabled ? `
          <div class="tint-warning card-pad stack-sm" style="border-radius:14px;">
            <div class="text-sm font-bold text-warning">尚未連接 Supabase（目前自動使用本機儲存）</div>
            <p class="text-xs text-muted" style="margin:0;">
              所有學習進度、XP、七日打卡與錯題庫目前都已安全儲存在本機瀏覽器。若要啟用跨手機／iPad 同步與家長檢視，只需在 Supabase 執行 <code>supabase/schema.sql</code>，並在 Vercel 環境變數填入 <code>SUPABASE_URL</code> 與 <code>SUPABASE_ANON_KEY</code> 後重新部署即可！
            </p>
          </div>
        ` : ''}

        ${cloudModalTab === 'account' ? `
          ${cloudCreds && cloudCreds.code ? `
            <div class="tint-success card-pad stack-sm" style="border-radius:14px;">
              <div class="row-between">
                <div>
                  <div class="text-xs text-success font-bold">☁️ 目前已登入學習檔案</div>
                  <div class="text-base font-extrabold">${escapeHtml(cloudCreds.displayName)} <span class="text-xs text-muted font-bold">（代號：${escapeHtml(cloudCreds.code)}）</span></div>
                </div>
                <span class="text-xs text-muted">最近同步：${syncTimeStr}</span>
              </div>
              <div class="row-wrap">
                <button onclick="pushCloudProfile(false)" ${!cloudStatus.enabled || cloudStatus.syncing ? 'disabled' : ''} class="btn btn-sm btn-primary">
                  ${cloudStatus.syncing ? '同步中...' : '立即同步至雲端'}
                </button>
                <button onclick="pullCloudProfile('${escapeHtml(cloudCreds.code)}', '${escapeHtml(cloudCreds.pin || '')}', false)" ${!cloudStatus.enabled || cloudStatus.syncing ? 'disabled' : ''} class="btn btn-sm btn-subtle">
                  從雲端重新載入
                </button>
                <button onclick="logoutCloudProfile()" class="btn btn-sm btn-error">切換其他學生</button>
              </div>
            </div>
          ` : ''}

          <form onsubmit="submitCloudForm(event)" class="subtle-box card-pad stack-sm">
            <div class="text-sm font-bold">${cloudCreds ? '切換或登入其他學習代號' : '登入或建立免費雲端學習代號'}</div>
            <p class="text-xs text-muted" style="margin:0;">只需記住一個「學習代號」，無論在手機、iPad 還是電腦打開同一個網址，輸入同一代號就能延續 XP、星數與錯題庫！</p>
            <div class="stack-sm">
              <div>
                <label class="text-xs font-bold" for="cloud-code-input">學習代號（必填，建議英文／數字或名字，如 ming）</label>
                <input id="cloud-code-input" required placeholder="例如：ming" value="${cloudCreds ? escapeHtml(cloudCreds.code) : ''}" />
              </div>
              <div>
                <label class="text-xs font-bold" for="cloud-name-input">顯示名稱（選填，例如：小明）</label>
                <input id="cloud-name-input" placeholder="例如：小明" value="${cloudCreds ? escapeHtml(cloudCreds.displayName) : ''}" />
              </div>
              <div>
                <label class="text-xs font-bold" for="cloud-pin-input">4 位數保護密碼（選填，防止他人誤改進度）</label>
                <input id="cloud-pin-input" type="password" inputmode="numeric" maxlength="8" placeholder="可留空" value="${cloudCreds ? escapeHtml(cloudCreds.pin || '') : ''}" />
              </div>
            </div>
            <button type="submit" ${!cloudStatus.enabled ? 'disabled' : ''} class="btn btn-primary btn-block">
              ☁️ 登入並同步雲端進度
            </button>
          </form>
        ` : `
          <div class="stack-sm">
            <div class="row-between">
              <div class="text-xs text-muted">家長或老師可在此即時檢視各學生的 XP、星數與待修復錯題數。</div>
              <button onclick="fetchLeaderboard()" ${!cloudStatus.enabled ? 'disabled' : ''} class="btn btn-sm btn-subtle">↻ 重新整理</button>
            </div>
            ${!cloudStatus.enabled ? `
              <div class="subtle-box card-pad text-center text-xs text-muted">連接 Supabase 後即會顯示雲端學習龍虎榜與家長進度總覽。</div>
            ` : leaderboardLoading ? `
              <div class="subtle-box card-pad text-center text-xs text-muted">正在從 Supabase 讀取最新進度...</div>
            ` : (!leaderboardCache || leaderboardCache.length === 0) ? `
              <div class="subtle-box card-pad text-center text-xs text-muted">目前尚無雲端學習檔案，先在「學習代號同步」建立第一個檔案吧！</div>
            ` : `
              <div class="table-wrap">
                <table class="study-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>學生</th>
                      <th>階級 / XP</th>
                      <th>星數</th>
                      <th>待修錯題</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${leaderboardCache.map((p, idx) => {
                      const rk = getRankInfo(p.xp || 0).rank;
                      return `
                        <tr>
                          <td class="font-bold tabular">${idx + 1}</td>
                          <td>
                            <div class="font-bold">${escapeHtml(p.display_name || p.code)}</div>
                            <div class="text-xs text-muted">${escapeHtml(p.code)}</div>
                          </td>
                          <td class="tabular">${rk.badge} ${rk.name}・<strong>${p.xp || 0}</strong></td>
                          <td class="text-warning font-bold tabular">★ ${p.stars || 0}</td>
                          <td class="${(p.wrong_count || 0) > 0 ? 'text-error font-bold' : 'text-success font-bold'} tabular">${p.wrong_count || 0} 條</td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        `}
      </div>
    </div>
  `;
}

// =========================================================================
// 3. CORE GAME LOGIC HELPERS
// =========================================================================

function addXp(amount, label) {
  const prevRank = getRankInfo(state.xp).rank.name;
  state.xp += amount;
  const nextRank = getRankInfo(state.xp).rank.name;
  saveState();
  if (label) showToast(`+${amount} XP｜${label}`, 'primary');
  if (nextRank !== prevRank) {
    playTone('win');
    showToast(`🎉 晉升階級：${nextRank}！`, 'success');
  }
}

function getRankInfo(xp) {
  let idx = 0;
  for (let i = 0; i < RANKS.length; i++) {
    if (xp >= RANKS[i].minXp) idx = i;
  }
  const rank = RANKS[idx];
  const next = RANKS[idx + 1] || null;
  const pct = next ? Math.min(100, Math.round(((xp - rank.minXp) / (next.minXp - rank.minXp)) * 100)) : 100;
  const remaining = next ? (next.minXp - xp) : 0;
  return { rank, level: idx + 1, next, pct, remaining };
}

function findQuestionById(qid) {
  const q = QUIZ_BANK.find(x => x.id === qid);
  if (q) return q;
  if (qid && qid.startsWith('g_')) {
    const [, sid, sidx] = qid.split('_').map(Number);
    const stg = STAGES.find(s => s.id === sid);
    const step = stg && stg.steps[sidx];
    if (step && step.check) {
      return {
        id: qid,
        stage: sid,
        type: 'mcq',
        q: step.check.q,
        options: step.check.options,
        answer: step.check.answer,
        explain: step.check.explain,
        tip: step.mnemonic
      };
    }
  }
  return null;
}

function getActiveWrongIds() {
  return Object.keys(state.wrongBank).filter(qid => !state.wrongBank[qid].mastered && findQuestionById(qid));
}

function getHealedWrongIds() {
  return Object.keys(state.wrongBank).filter(qid => state.wrongBank[qid].mastered && findQuestionById(qid));
}

function recordAnswerResult(qid, isCorrect) {
  if (!isCorrect) {
    const existing = state.wrongBank[qid] || { count: 0, streak: 0, mastered: false };
    state.wrongBank[qid] = {
      count: existing.count + 1,
      streak: 0,
      mastered: false,
      lastWrongAt: Date.now()
    };
  } else if (state.wrongBank[qid] && !state.wrongBank[qid].mastered) {
    const entry = state.wrongBank[qid];
    entry.streak = (entry.streak || 0) + 1;
    if (entry.streak >= 2) {
      entry.mastered = true;
      addXp(25, '錯題連續答對 2 次，成功修復！');
    }
  }
  saveState();
}

function checkBadges() {
  const unlock = (id) => {
    if (!state.badges[id]) {
      state.badges[id] = true;
      const b = BADGES.find(x => x.id === id);
      if (b) showToast(`🏅 解鎖徽章：${b.name}`, 'success');
    }
  };
  const guidedCount = Object.keys(state.guidedDone).length;
  const totalGuidedSteps = STAGES.reduce((acc, s) => acc + s.steps.length, 0);
  const totalStars = STAGES.reduce((acc, s) => acc + (state.stageStars[s.id] || 0), 0);
  const masteredFc = FLASHCARDS.filter(f => state.flashStatus[f.id] === 'mastered').length;
  const healedCount = getHealedWrongIds().length;
  const gamesCount = Object.keys(state.gamesWon).length;

  if (guidedCount >= 1 || totalStars >= 1) unlock('first_step');
  if (masteredFc >= 15) unlock('flash_15');
  if (state.maxCombo >= 5) unlock('combo_5');
  if (healedCount >= 3) unlock('healer');
  if (gamesCount >= 2) unlock('gamer');
  if (guidedCount >= totalGuidedSteps) unlock('all_guides');
  if (state.bossBest >= 80) unlock('boss_clear');
  if (totalStars >= 12) unlock('stars_12');
}

function showToast(msg, tone = 'primary') {
  const container = document.getElementById('toast-container');
  if (!container) return;
  const el = document.createElement('div');
  const toneClass = tone === 'success' ? 'tint-success text-success' :
                    tone === 'error' ? 'tint-error text-error' :
                    'tint-primary text-primary';
  el.className = `toast-item animate-pop ${toneClass}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transition = 'opacity 0.25s ease';
    setTimeout(() => el.remove(), 260);
  }, 2600);
}

function updateHud() {
  const info = getRankInfo(state.xp);
  const totalStars = STAGES.reduce((acc, s) => acc + (state.stageStars[s.id] || 0), 0);
  const wrongCount = getActiveWrongIds().length;
  const isDark = document.documentElement.classList.contains('dark');

  document.getElementById('hud-rank').textContent = `${info.rank.badge} ${info.rank.name} Lv.${info.level}`;
  document.getElementById('hud-xp').textContent = `${state.xp} XP`;
  document.getElementById('hud-stars').textContent = `★ ${totalStars} / ${STAGES.length * 3}`;
  document.getElementById('hud-wrong-count').textContent = wrongCount;
  document.getElementById('hud-xp-bar').style.width = `${info.pct}%`;
  document.getElementById('hud-next-rank').textContent = info.next
    ? `距「${info.next.name}」尚欠 ${info.remaining} XP`
    : '已達最高階級！';
  document.getElementById('btn-sound-toggle').textContent = state.soundOn ? '🔊' : '🔇';
  document.getElementById('btn-theme-toggle').textContent = isDark ? '☀️' : '🌙';

  const cloudBtn = document.getElementById('btn-cloud-sync');
  if (cloudStatus.syncing) {
    cloudBtn.className = 'btn btn-sm btn-warning';
    cloudBtn.textContent = '☁️ 同步中...';
  } else if (cloudStatus.enabled && cloudCreds && cloudCreds.code) {
    cloudBtn.className = 'btn btn-sm btn-success';
    cloudBtn.textContent = `☁️ ${cloudCreds.displayName}`;
  } else if (cloudStatus.enabled) {
    cloudBtn.className = 'btn btn-sm btn-subtle';
    cloudBtn.textContent = '☁️ 登入同步';
  } else {
    cloudBtn.className = 'btn btn-sm btn-subtle';
    cloudBtn.textContent = '💾 本機模式';
  }

  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === currentTab);
  });
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatClozeText(text) {
  return escapeHtml(text).replace(/\{\{([^}]+)\}\}/g, (_, term) =>
    `<span class="cloze-term" onclick="this.classList.toggle('revealed')">${term}</span>`
  );
}

function shuffle(arr) {
  const copy = arr.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function switchTab(tab) {
  currentTab = tab;
  if (tab === 'flashcards' && fcQueue.length === 0) rebuildFlashcardQueue();
  updateHud();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =========================================================================
// 4. VIEW RENDERERS
// =========================================================================

function render() {
  const root = document.getElementById('app-root');
  if (currentTab === 'map') root.innerHTML = renderMapView();
  else if (currentTab === 'guide') root.innerHTML = renderGuideView();
  else if (currentTab === 'flashcards') root.innerHTML = renderFlashcardView();
  else if (currentTab === 'quiz') root.innerHTML = renderQuizView();
  else if (currentTab === 'games') root.innerHTML = renderGamesView();
  else if (currentTab === 'mistakes') root.innerHTML = renderMistakesView();
}

// -------------------- VIEW 1: MAP & 7-DAY STUDY PLAN --------------------
function renderMapView() {
  const totalStars = STAGES.reduce((acc, s) => acc + (state.stageStars[s.id] || 0), 0);
  const masteredFc = FLASHCARDS.filter(f => state.flashStatus[f.id] === 'mastered').length;
  const wrongCount = getActiveWrongIds().length;
  const healedCount = getHealedWrongIds().length;
  const totalSteps = STAGES.reduce((acc, s) => acc + s.steps.length, 0);
  const doneSteps = Object.keys(state.guidedDone).length;

  let recTitle = '開始第一關：百家爭鳴引導學習';
  let recDesc = '循序漸進讀懂重點＋用口訣記熟，再挑戰測驗賺 XP！';
  let recAction = 'openGuide(1, 0)';
  if (wrongCount >= 3) {
    recTitle = `優先修復 ${wrongCount} 條錯題！`;
    recDesc = '趁記憶猶新立刻重溫答錯題目，連續答對 2 次即可修復並獲 +25 XP 獎勵。';
    recAction = 'startMistakeQuiz()';
  } else {
    const nextStage = STAGES.find(s => (state.stageStars[s.id] || 0) < 2);
    if (nextStage) {
      const sDone = nextStage.steps.filter((_, i) => state.guidedDone[`${nextStage.id}_${i}`]).length;
      if (sDone < nextStage.steps.length) {
        recTitle = `繼續引導學習：${nextStage.code}・${nextStage.title}`;
        recDesc = `已完成 ${sDone}/${nextStage.steps.length} 步，完成要點後即可挑戰通關測驗！`;
        recAction = `openGuide(${nextStage.id}, ${sDone})`;
      } else {
        recTitle = `挑戰過關測驗：${nextStage.code}・${nextStage.title}`;
        recDesc = '引導學習已完成，立即挑戰測驗衝刺 3 顆星！';
        recAction = `startStageQuiz(${nextStage.id})`;
      }
    } else {
      recTitle = '挑戰 15 題終極「中史狀元」Boss 戰！';
      recDesc = '六大關卡皆已達標，來一場跨單元實戰測試吧！';
      recAction = 'startBossQuiz()';
    }
  }

  return `
    <div class="stack-lg animate-pop">
      <section class="card card-pad row-between">
        <div class="stack-sm" style="flex:1; min-width:240px;">
          <div class="text-xs font-bold text-primary">今日建議學習路徑</div>
          <h2 class="text-lg font-extrabold" style="margin:0;">${recTitle}</h2>
          <p class="text-sm text-muted" style="margin:0;">${recDesc}</p>
        </div>
        <div class="row-wrap">
          <button onclick="${recAction}" class="btn btn-primary btn-lg">立即出發 →</button>
          <button onclick="startBossQuiz()" class="btn btn-subtle btn-lg">👑 Boss 總複習</button>
        </div>
      </section>

      <section class="grid-4">
        <div class="card card-pad">
          <div class="text-xs text-muted">引導學習進度</div>
          <div class="text-xl font-extrabold tabular" style="margin-top:4px;">${doneSteps} <span class="text-xs text-muted">/ ${totalSteps} 步</span></div>
        </div>
        <div class="card card-pad">
          <div class="text-xs text-muted">關卡星數</div>
          <div class="text-xl font-extrabold tabular text-warning" style="margin-top:4px;">★ ${totalStars} <span class="text-xs text-muted">/ ${STAGES.length * 3}</span></div>
        </div>
        <div class="card card-pad">
          <div class="text-xs text-muted">閃卡已記熟</div>
          <div class="text-xl font-extrabold tabular text-success" style="margin-top:4px;">${masteredFc} <span class="text-xs text-muted">/ ${FLASHCARDS.length}</span></div>
        </div>
        <div class="card card-pad" style="cursor:pointer;" onclick="switchTab('mistakes')">
          <div class="text-xs text-muted">錯題待修 / 已修</div>
          <div class="text-xl font-extrabold tabular" style="margin-top:4px;"><span class="text-error">${wrongCount}</span> <span class="text-xs text-muted">/ ${healedCount} 已修</span></div>
        </div>
      </section>

      <section class="stack-sm">
        <div class="row-between">
          <h2 class="text-base font-extrabold" style="margin:0;">六大歷史闖關地圖（涵蓋全部 22 頁）</h2>
          <span class="text-xs text-muted">建議順序：引導學習 → 閃卡 → 闖關測驗</span>
        </div>
        <div class="grid-2">
          ${STAGES.map(s => {
            const stars = state.stageStars[s.id] || 0;
            const best = state.stageBest[s.id];
            const stepsDone = s.steps.filter((_, i) => state.guidedDone[`${s.id}_${i}`]).length;
            const stageWrong = getActiveWrongIds().filter(id => {
              const q = findQuestionById(id);
              return q && q.stage === s.id;
            }).length;
            const starStr = [1, 2, 3].map(n => n <= stars ? '★' : '☆').join('');
            return `
              <article class="card card-pad stack-sm" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div class="stack-sm">
                  <div class="row-between">
                    <div class="row-wrap">
                      <span class="tag tint-primary text-primary">${s.code}</span>
                      <span class="text-xs text-muted">${s.era}・${s.pages}</span>
                    </div>
                    <span class="star-text font-bold ${stars > 0 ? 'text-warning' : 'text-muted'}">${starStr}</span>
                  </div>
                  <h3 class="text-base font-extrabold" style="margin:0;">${s.title}</h3>
                  <p class="text-xs text-muted" style="margin:0;">${s.summary}</p>
                </div>
                <div class="stack-sm">
                  <hr class="divider" style="margin:8px 0;" />
                  <div class="row-between text-xs text-muted">
                    <span>引導：${stepsDone}/${s.steps.length} 步</span>
                    <span>最高分：${best !== undefined ? best + '%' : '未測驗'}</span>
                    ${stageWrong > 0 ? `<span class="text-error font-bold">錯題 ${stageWrong} 條</span>` : `<span class="text-success font-bold">無待修錯題</span>`}
                  </div>
                  <div class="grid-btn-3">
                    <button onclick="openGuide(${s.id}, 0)" class="btn btn-sm btn-subtle">🧭 引導</button>
                    <button onclick="openFlashcardsForStage(${s.id})" class="btn btn-sm btn-subtle">🃏 閃卡</button>
                    <button onclick="startStageQuiz(${s.id})" class="btn btn-sm btn-primary">⚔️ 闖關</button>
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card card-pad stack-md">
        <div class="row-between">
          <div>
            <h2 class="text-base font-extrabold" style="margin:0;">📅 七日反覆溫習計劃表（每日 20–30 分鐘）</h2>
            <div class="text-xs text-muted">完成每日目標後打勾記錄，賺取每日打卡 +20 XP！</div>
          </div>
          <span class="text-xs font-bold text-primary tabular">已完成 ${Object.values(state.checkedDays).filter(Boolean).length} / 7 日</span>
        </div>
        <div class="stack-sm">
          ${STUDY_PLAN_7DAYS.map(d => {
            const checked = !!state.checkedDays[d.day];
            return `
              <div class="${checked ? 'tint-success' : 'subtle-box'}" style="padding:12px 14px; border-radius:14px; display:flex; align-items:flex-start; gap:12px;">
                <button onclick="toggleStudyDay(${d.day})" class="check-box ${checked ? 'checked' : ''}" aria-label="標記第${d.day}日完成">
                  ${checked ? '✓' : ''}
                </button>
                <div style="flex:1; min-width:0;">
                  <div class="text-sm font-bold" style="${checked ? 'text-decoration:line-through; opacity:0.75;' : ''}">${d.title}</div>
                  <div class="text-xs text-muted">${d.goal}</div>
                </div>
                <button onclick="${d.day === 7 ? 'startBossQuiz()' : `openGuide(${d.stages[0]}, 0)`}" class="btn btn-sm btn-subtle">前往</button>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="card card-pad stack-md">
        <div class="row-between">
          <h2 class="text-base font-extrabold" style="margin:0;">🏅 學習成就徽章（${Object.keys(state.badges).length} / ${BADGES.length}）</h2>
          <button onclick="confirmResetProgress()" class="btn btn-sm btn-subtle text-muted">重設本機進度</button>
        </div>
        <div class="grid-4">
          ${BADGES.map(b => {
            const got = !!state.badges[b.id];
            return `
              <div class="${got ? 'tint-primary' : 'subtle-box'}" style="padding:13px; border-radius:14px; ${got ? '' : 'opacity:0.62;'}">
                <div class="text-xl">${b.icon}</div>
                <div class="text-xs font-extrabold" style="margin-top:4px;">${b.name}</div>
                <div class="text-xs text-muted" style="margin-top:2px;">${b.desc}</div>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}

function toggleStudyDay(day) {
  const wasChecked = !!state.checkedDays[day];
  state.checkedDays[day] = !wasChecked;
  if (!wasChecked) {
    playTone('good');
    addXp(20, `完成 Day ${day} 溫習打卡`);
  } else {
    saveState();
  }
  render();
}

function confirmResetProgress() {
  if (confirm('確定要清除目前本機的所有學習進度、XP 與錯題紀錄，重新開始嗎？')) {
    state = defaultState();
    guideCheckAnswered = {};
    saveState();
    showToast('已重設學習紀錄', 'primary');
    render();
  }
}

// -------------------- VIEW 2: GUIDED LEARNING --------------------
function openGuide(stageId, stepIdx = 0) {
  guideStageId = stageId;
  const stage = STAGES.find(s => s.id === stageId);
  guideStepIdx = Math.min(stepIdx, stage.steps.length - 1);
  switchTab('guide');
}

function renderGuideView() {
  const stage = STAGES.find(s => s.id === guideStageId);
  const step = stage.steps[guideStepIdx];
  const stepKey = `${stage.id}_${guideStepIdx}`;
  const isStepDone = !!state.guidedDone[stepKey];
  const answeredIdx = guideCheckAnswered[stepKey];

  return `
    <div class="stack-md animate-pop">
      <div class="step-strip">
        ${STAGES.map(s => {
          const active = s.id === guideStageId;
          const sDone = s.steps.every((_, i) => state.guidedDone[`${s.id}_${i}`]);
          return `<button onclick="openGuide(${s.id}, 0)" class="btn btn-sm ${active ? 'btn-primary' : 'btn-subtle'}">${s.code} ${sDone ? '✓' : ''}</button>`;
        }).join('')}
      </div>

      <section class="card card-pad stack-sm">
        <div class="row-between">
          <div>
            <div class="text-xs font-bold text-primary">${stage.code}・${stage.era}・課本 ${stage.pages}</div>
            <h2 class="text-lg font-extrabold" style="margin:2px 0 0;">${stage.title}</h2>
          </div>
          <button onclick="toggleMaskKeywords()" class="btn btn-sm ${maskKeywords ? 'btn-primary' : 'btn-subtle'}">
            ${maskKeywords ? '👁️ 遮蔽自測中（點擊空白揭曉）' : '🙈 開啟「遮蔽關鍵詞」自測'}
          </button>
        </div>

        <div class="row-wrap">
          ${stage.steps.map((st, idx) => {
            const done = !!state.guidedDone[`${stage.id}_${idx}`];
            const current = idx === guideStepIdx;
            const cls = current ? 'btn-primary' : done ? 'btn-success' : 'btn-subtle';
            return `<button onclick="selectGuideStep(${idx})" class="btn btn-sm ${cls}" style="flex:1;">第 ${idx + 1} 步 ${done ? '✓' : ''}</button>`;
          }).join('')}
        </div>
      </section>

      <section class="card card-pad stack-md ${maskKeywords ? 'mask-active' : ''}">
        <div class="row-between">
          <h3 class="text-base font-extrabold" style="margin:0;">${step.title}</h3>
          ${isStepDone ? '<span class="tag tint-success text-success">✓ 已完成本步</span>' : ''}
        </div>

        <div class="tint-warning" style="padding:13px 15px; border-radius:14px;">
          <div class="text-xs font-extrabold text-warning">💡 記憶口訣與速記秘笈</div>
          <div class="text-sm" style="margin-top:3px;">${escapeHtml(step.mnemonic)}</div>
        </div>

        <ul class="bullet-list stack-sm">
          ${step.points.map(pt => `
            <li class="bullet-item">
              <span class="bullet-dot"></span>
              <span>${formatClozeText(pt)}</span>
            </li>
          `).join('')}
        </ul>

        ${step.table ? `
          <div class="table-wrap">
            <table class="study-table">
              <thead>
                <tr>${step.table.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr>
              </thead>
              <tbody>
                ${step.table.rows.map(row => `
                  <tr>${row.map((cell, ci) => `<td class="${ci === 0 ? 'font-bold' : ''}">${escapeHtml(cell)}</td>`).join('')}</tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        <div class="tint-error" style="padding:12px 14px; border-radius:14px; font-size:13px;">
          <strong class="text-error">⚠️ 考試重點提醒：</strong>${escapeHtml(step.trap)}
        </div>

        <hr class="divider" />

        <div class="stack-sm">
          <div class="row-between">
            <span class="text-xs font-extrabold text-primary">⚡ 即時小檢查（答對完成本步 ＋15 XP）</span>
            <span class="text-xs text-muted">答錯自動加入錯題庫</span>
          </div>
          <div class="text-sm font-bold">${escapeHtml(step.check.q)}</div>
          <div class="grid-2">
            ${step.check.options.map((opt, oi) => {
              let extra = '';
              if (answeredIdx !== undefined) {
                if (oi === step.check.answer) extra = 'tint-success text-success font-bold';
                else if (oi === answeredIdx) extra = 'tint-error text-error';
              }
              return `
                <button onclick="answerGuideCheck('${stepKey}', ${oi})" ${answeredIdx !== undefined ? 'disabled' : ''} class="option-btn ${extra}">
                  <span class="option-letter">${['A','B','C','D'][oi]}</span>
                  <span>${escapeHtml(opt)}</span>
                </button>
              `;
            }).join('')}
          </div>
          ${answeredIdx !== undefined ? `
            <div class="${answeredIdx === step.check.answer ? 'tint-success' : 'tint-error'}" style="padding:12px 14px; border-radius:12px; font-size:13px;">
              <div class="font-bold">${answeredIdx === step.check.answer ? '✅ 掌握正確！' : '❌ 答錯了，已自動收錄到錯題診療室！'}</div>
              <div style="margin-top:3px;">${escapeHtml(step.check.explain)}</div>
            </div>
          ` : ''}
        </div>

        <div class="row-between" style="padding-top:6px;">
          <button onclick="selectGuideStep(${guideStepIdx - 1})" ${guideStepIdx === 0 ? 'disabled' : ''} class="btn btn-subtle">← 上一步</button>
          <div class="row-wrap">
            ${!isStepDone ? `<button onclick="markGuideStepDone('${stepKey}')" class="btn btn-subtle">標記已讀熟</button>` : ''}
            ${guideStepIdx < stage.steps.length - 1
              ? `<button onclick="selectGuideStep(${guideStepIdx + 1})" class="btn btn-primary">下一步 →</button>`
              : `<button onclick="startStageQuiz(${stage.id})" class="btn btn-primary">⚔️ 挑戰${stage.code}測驗！</button>`
            }
          </div>
        </div>
      </section>
    </div>
  `;
}

function selectGuideStep(idx) {
  const stage = STAGES.find(s => s.id === guideStageId);
  if (idx < 0 || idx >= stage.steps.length) return;
  guideStepIdx = idx;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMaskKeywords() {
  maskKeywords = !maskKeywords;
  render();
}

function markGuideStepDone(stepKey) {
  if (!state.guidedDone[stepKey]) {
    state.guidedDone[stepKey] = true;
    playTone('good');
    addXp(10, '完成引導學習步驟');
  }
  render();
}

function answerGuideCheck(stepKey, chosen) {
  const [sid, sidx] = stepKey.split('_').map(Number);
  const step = STAGES.find(s => s.id === sid).steps[sidx];
  guideCheckAnswered[stepKey] = chosen;
  const correct = chosen === step.check.answer;
  recordAnswerResult('g_' + stepKey, correct);
  if (correct) {
    playTone('good');
    if (!state.guidedDone[stepKey]) {
      state.guidedDone[stepKey] = true;
      addXp(15, '小檢查答對！');
    } else {
      saveState();
    }
  } else {
    playTone('bad');
    showToast('已自動加入「錯題重溫診療室」，可隨時特訓修復！', 'error');
  }
  render();
}

// -------------------- VIEW 3: FLASHCARDS --------------------
function openFlashcardsForStage(stageId) {
  fcStageFilter = String(stageId);
  fcOnlyUnmastered = false;
  rebuildFlashcardQueue();
  switchTab('flashcards');
}

function rebuildFlashcardQueue() {
  let list = FLASHCARDS.filter(f => fcStageFilter === 'all' || String(f.stage) === fcStageFilter);
  if (fcOnlyUnmastered) list = list.filter(f => state.flashStatus[f.id] !== 'mastered');
  const weight = (id) => {
    const st = state.flashStatus[id];
    if (st === 'learning') return 0;
    if (!st || st === 'new') return 1;
    return 2;
  };
  fcQueue = shuffle(list).sort((a, b) => weight(a.id) - weight(b.id));
  fcIdx = 0;
  fcFlipped = false;
}

function renderFlashcardView() {
  const masteredCount = FLASHCARDS.filter(f => state.flashStatus[f.id] === 'mastered').length;
  const card = fcQueue[fcIdx];

  return `
    <div class="stack-md animate-pop">
      <section class="card card-pad stack-sm">
        <div class="row-between">
          <div>
            <h2 class="text-base font-extrabold" style="margin:0;">🃏 間隔重複溫習閃卡</h2>
            <div class="text-xs text-muted">點擊卡片翻面；按「還未記熟」會自動安排 2 張後再考你一次！</div>
          </div>
          <span class="text-xs font-extrabold text-success tabular">已記熟 ${masteredCount} / ${FLASHCARDS.length}</span>
        </div>
        <div class="row-wrap">
          <button onclick="setFcFilter('all')" class="btn btn-sm ${fcStageFilter === 'all' ? 'btn-primary' : 'btn-subtle'}">全部</button>
          ${STAGES.map(s => `<button onclick="setFcFilter('${s.id}')" class="btn btn-sm ${fcStageFilter === String(s.id) ? 'btn-primary' : 'btn-subtle'}">${s.code}</button>`).join('')}
          <button onclick="toggleFcUnmastered()" class="btn btn-sm ${fcOnlyUnmastered ? 'btn-warning' : 'btn-subtle'}" style="margin-left:auto;">
            ${fcOnlyUnmastered ? '✓ 只看未熟卡片' : '只看未熟卡片'}
          </button>
        </div>
      </section>

      ${!card ? `
        <section class="card card-pad text-center stack-sm" style="padding:36px 20px;">
          <div style="font-size:40px;">🎉</div>
          <h3 class="text-lg font-extrabold" style="margin:0;">這組閃卡你已全部記熟！</h3>
          <p class="text-sm text-muted" style="margin:0;">可以切換其他關卡，或重新抽卡反覆鞏固記憶。</p>
          <div><button onclick="fcOnlyUnmastered=false; rebuildFlashcardQueue(); render();" class="btn btn-primary">重新抽卡反覆溫習</button></div>
        </section>
      ` : `
        <section class="stack-sm">
          <div class="row-between text-xs text-muted" style="padding:0 4px;">
            <span>第 ${fcIdx + 1} / ${fcQueue.length} 張</span>
            <span>狀態：${state.flashStatus[card.id] === 'mastered' ? '✅ 已記熟' : state.flashStatus[card.id] === 'learning' ? '🔄 溫習中' : '🆕 新卡片'}</span>
          </div>

          <div class="flashcard-scene">
            <div onclick="flipCard()" class="flashcard-inner ${fcFlipped ? 'is-flipped' : ''}">
              <div class="flashcard-face card">
                <div class="row-between">
                  <span class="tag tint-primary text-primary">第${card.stage}關・${card.tag}</span>
                  <span class="text-xs text-muted">點擊翻面看答案 ↻</span>
                </div>
                <div class="text-center" style="padding:26px 8px;">
                  <div class="text-lg font-extrabold">${escapeHtml(card.front)}</div>
                  <div class="text-xs text-muted" style="margin-top:12px;">💡 提示：${escapeHtml(card.hint)}</div>
                </div>
                <div class="text-center text-xs font-bold text-primary">先在心裡說出答案，再點擊卡片核對</div>
              </div>

              <div class="flashcard-face flashcard-back card tint-primary">
                <div class="row-between">
                  <span class="tag btn-primary">標準要點答案</span>
                  <span class="text-xs text-muted">點擊翻回題面 ↻</span>
                </div>
                <div class="text-base pre-line font-bold" style="padding:18px 4px;">${escapeHtml(card.back)}</div>
                <div class="text-xs text-muted">💡 ${escapeHtml(card.hint)}</div>
              </div>
            </div>
          </div>

          <div class="grid-btn-3">
            <button onclick="rateFlashcard('again')" class="btn btn-error" style="flex-direction:column; padding:12px 8px;">
              <span>😅 還未記熟</span><span class="text-xs text-muted">稍後重考</span>
            </button>
            <button onclick="rateFlashcard('learning')" class="btn btn-warning" style="flex-direction:column; padding:12px 8px;">
              <span>🤔 有點印象</span><span class="text-xs text-muted">+5 XP</span>
            </button>
            <button onclick="rateFlashcard('mastered')" class="btn btn-success" style="flex-direction:column; padding:12px 8px;">
              <span>✅ 完全記住</span><span class="text-xs text-muted">+12 XP</span>
            </button>
          </div>
        </section>
      `}
    </div>
  `;
}

function setFcFilter(val) { fcStageFilter = val; rebuildFlashcardQueue(); render(); }
function toggleFcUnmastered() { fcOnlyUnmastered = !fcOnlyUnmastered; rebuildFlashcardQueue(); render(); }
function flipCard() { fcFlipped = !fcFlipped; render(); }

function rateFlashcard(rating) {
  const card = fcQueue[fcIdx];
  if (!card) return;
  if (rating === 'again') {
    state.flashStatus[card.id] = 'learning';
    fcQueue.splice(Math.min(fcQueue.length, fcIdx + 3), 0, card);
    playTone('bad');
    showToast('已安排 2 張後再次重溫這張卡片！', 'error');
    saveState();
  } else if (rating === 'learning') {
    if (state.flashStatus[card.id] !== 'mastered') state.flashStatus[card.id] = 'learning';
    playTone('good');
    addXp(5);
  } else if (rating === 'mastered') {
    const was = state.flashStatus[card.id] === 'mastered';
    state.flashStatus[card.id] = 'mastered';
    playTone('good');
    addXp(was ? 4 : 12, was ? '' : '記熟一張閃卡！');
  }
  fcFlipped = false;
  fcIdx++;
  if (fcIdx >= fcQueue.length) {
    rebuildFlashcardQueue();
    showToast('本輪閃卡已溫習完畢，自動重新洗牌！', 'success');
  }
  render();
}

// -------------------- VIEW 4: QUIZZES & BOSS --------------------
function buildShuffledQuestion(q) {
  if (q.type === 'tf') {
    return { ...q, shuffledOptions: q.options.slice(), correctIdx: q.answer };
  }
  const mixed = shuffle(q.options.map((text, idx) => ({ text, isRight: idx === q.answer })));
  return { ...q, shuffledOptions: mixed.map(x => x.text), correctIdx: mixed.findIndex(x => x.isRight) };
}

function startStageQuiz(stageId) {
  const stg = STAGES.find(s => s.id === stageId);
  const qs = shuffle(QUIZ_BANK.filter(q => q.stage === stageId)).map(buildShuffledQuestion);
  quizSession = {
    mode: 'stage', stageId,
    title: `${stg.code}闖關測驗：${stg.title}`,
    questions: qs, idx: 0, selected: null, score: 0, combo: 0, maxCombo: 0, hearts: null, finished: false, wrongInRun: []
  };
  switchTab('quiz');
}

function startBossQuiz() {
  const qs = shuffle(QUIZ_BANK).slice(0, 15).map(buildShuffledQuestion);
  quizSession = {
    mode: 'boss', stageId: null,
    title: '👑 終極中史狀元 Boss 戰（全六關隨機 15 題）',
    questions: qs, idx: 0, selected: null, score: 0, combo: 0, maxCombo: 0, hearts: 5, finished: false, wrongInRun: []
  };
  switchTab('quiz');
}

function startMistakeQuiz() {
  const wrongIds = getActiveWrongIds();
  if (wrongIds.length === 0) {
    showToast('太棒了！目前沒有待修復的錯題！', 'success');
    switchTab('mistakes');
    return;
  }
  const qs = shuffle(wrongIds.map(id => findQuestionById(id)).filter(Boolean)).map(buildShuffledQuestion);
  quizSession = {
    mode: 'mistakes', stageId: null,
    title: `🏥 錯題修復特訓（共 ${qs.length} 條待修復錯題）`,
    questions: qs, idx: 0, selected: null, score: 0, combo: 0, maxCombo: 0, hearts: null, finished: false, wrongInRun: []
  };
  switchTab('quiz');
}

function renderQuizView() {
  if (!quizSession) {
    const wrongCount = getActiveWrongIds().length;
    return `
      <div class="stack-md animate-pop">
        <section class="card card-pad row-between">
          <div style="flex:1; min-width:240px;">
            <h2 class="text-lg font-extrabold" style="margin:0;">⚔️ 選擇測驗模式</h2>
            <p class="text-xs text-muted" style="margin:4px 0 0;">共收錄 ${QUIZ_BANK.length} 條涵蓋全部 22 頁的精選題目（選擇題、是非陷阱題、關鍵字填空）。答錯一律自動收進錯題診療室！</p>
          </div>
          <div class="row-wrap">
            <button onclick="startBossQuiz()" class="btn btn-primary btn-lg">👑 15 題 Boss 總戰</button>
            ${wrongCount > 0 ? `<button onclick="startMistakeQuiz()" class="btn btn-error btn-lg">🏥 錯題特訓 (${wrongCount})</button>` : ''}
          </div>
        </section>

        <div class="grid-3">
          ${STAGES.map(s => {
            const stars = state.stageStars[s.id] || 0;
            const best = state.stageBest[s.id];
            const qCount = QUIZ_BANK.filter(q => q.stage === s.id).length;
            return `
              <div class="card card-pad stack-sm" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div class="stack-sm">
                  <div class="row-between">
                    <span class="text-xs font-bold text-primary">${s.code}・${qCount} 題</span>
                    <span class="star-text text-warning">${[1,2,3].map(n => n <= stars ? '★' : '☆').join('')}</span>
                  </div>
                  <h3 class="text-base font-extrabold" style="margin:0;">${s.title}</h3>
                  <div class="text-xs text-muted">最高紀錄：${best !== undefined ? best + '%' : '未挑戰'}</div>
                </div>
                <button onclick="startStageQuiz(${s.id})" class="btn btn-primary btn-block">開始闖關 →</button>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  if (quizSession.finished) {
    const total = quizSession.questions.length;
    const pct = Math.round((quizSession.score / total) * 100);
    const stars = pct >= 95 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0;
    const grade = pct >= 90 ? '甲等（狀元水準！）' : pct >= 75 ? '乙等（表現優秀！）' : pct >= 60 ? '丙等（順利過關）' : '尚需努力（快去修復錯題！）';

    return `
      <div class="stack-md animate-pop">
        <section class="card card-pad text-center stack-sm" style="padding:28px 20px;">
          <div style="font-size:42px;">${pct >= 80 ? '🏆' : pct >= 60 ? '🎯' : '💪'}</div>
          <div class="text-xs font-bold text-primary">${quizSession.title}</div>
          <h2 class="text-2xl font-extrabold tabular" style="margin:0;">${quizSession.score} / ${total} 題（${pct}%）</h2>
          <div class="text-sm font-bold">${grade}</div>
          ${quizSession.mode === 'stage' ? `<div class="text-2xl text-warning" style="letter-spacing:4px;">${[1,2,3].map(n => n <= stars ? '★' : '☆').join('')}</div>` : ''}
          <div class="row-wrap text-xs text-muted" style="justify-content:center; gap:16px;">
            <span>最高連擊：🔥 ${quizSession.maxCombo}</span>
            <span>本場答錯：${quizSession.wrongInRun.length} 題</span>
          </div>
          <div class="row-wrap" style="justify-content:center; padding-top:8px;">
            ${quizSession.wrongInRun.length > 0 ? `<button onclick="startMistakeQuiz()" class="btn btn-error">🏥 立刻重溫錯題 (${getActiveWrongIds().length})</button>` : ''}
            <button onclick="${quizSession.mode === 'stage' ? `startStageQuiz(${quizSession.stageId})` : quizSession.mode === 'boss' ? 'startBossQuiz()' : 'startMistakeQuiz()'}" class="btn btn-primary">再戰一次</button>
            <button onclick="quizSession=null; render();" class="btn btn-subtle">返回關卡列表</button>
          </div>
        </section>

        ${quizSession.wrongInRun.length > 0 ? `
          <section class="card card-pad stack-sm">
            <h3 class="text-sm font-extrabold text-error" style="margin:0;">本場錯題即時複盤（已自動存入錯題庫）</h3>
            ${quizSession.wrongInRun.map(w => `
              <div class="subtle-box" style="padding:12px 14px;" class="stack-sm">
                <div class="text-sm font-bold">${escapeHtml(w.q)}</div>
                <div class="text-xs text-success font-bold" style="margin-top:4px;">正確答案：${escapeHtml(w.correctText)}</div>
                <div class="text-xs text-muted" style="margin-top:3px;">${escapeHtml(w.explain)}</div>
                <div class="text-xs text-primary font-bold" style="margin-top:3px;">💡 ${escapeHtml(w.tip)}</div>
              </div>
            `).join('')}
          </section>
        ` : ''}
      </div>
    `;
  }

  const q = quizSession.questions[quizSession.idx];
  const progressPct = Math.round(((quizSession.idx + (quizSession.selected !== null ? 1 : 0)) / quizSession.questions.length) * 100);
  const typeLabel = q.type === 'tf' ? '是非陷阱題' : q.type === 'fill' ? '關鍵字填空' : '單項選擇題';
  const wrongInfo = state.wrongBank[q.id];

  return `
    <div class="stack-md animate-pop">
      <section class="card card-pad stack-sm">
        <div class="row-between text-xs">
          <span class="font-bold text-primary">${quizSession.title}</span>
          <div class="row-wrap">
            ${quizSession.hearts !== null ? `<span>${'❤️'.repeat(Math.max(0, quizSession.hearts))}${'🤍'.repeat(Math.max(0, 5 - quizSession.hearts))}</span>` : ''}
            ${quizSession.combo >= 2 ? `<span class="tag tint-warning text-warning">🔥 ${quizSession.combo} 連擊</span>` : ''}
            <span class="text-muted tabular">第 ${quizSession.idx + 1} / ${quizSession.questions.length} 題</span>
            <button onclick="quizSession=null; render();" class="btn btn-sm btn-subtle">退出</button>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </section>

      <section class="card card-pad stack-md">
        <div class="row-between">
          <span class="tag tint-primary text-primary">第${q.stage}關・${typeLabel}</span>
          ${wrongInfo && !wrongInfo.mastered ? `<span class="tag tint-warning text-warning">錯題修復中（連對 ${wrongInfo.streak || 0}/2）</span>` : ''}
        </div>

        <h3 class="text-lg font-extrabold" style="margin:0;">${escapeHtml(q.q)}</h3>

        <div class="stack-sm">
          ${q.shuffledOptions.map((opt, oi) => {
            let cls = '';
            if (quizSession.selected !== null) {
              if (oi === q.correctIdx) cls = 'tint-success text-success font-bold';
              else if (oi === quizSession.selected) cls = 'tint-error text-error animate-shake';
              else cls = 'text-muted';
            }
            return `
              <button onclick="selectQuizOption(${oi})" ${quizSession.selected !== null ? 'disabled' : ''} class="option-btn ${cls}">
                <span class="option-letter">${['A','B','C','D'][oi]}</span>
                <span>${escapeHtml(opt)}</span>
              </button>
            `;
          }).join('')}
        </div>

        ${quizSession.selected !== null ? `
          <div class="${quizSession.selected === q.correctIdx ? 'tint-success' : 'tint-error'} animate-pop" style="padding:14px 16px; border-radius:14px; font-size:13px;">
            <div class="font-extrabold">${quizSession.selected === q.correctIdx ? '✅ 答對了！幹得好！' : '❌ 答錯了！已自動收進「錯題重溫診療室」'}</div>
            <div style="margin-top:4px;">${escapeHtml(q.explain)}</div>
            <div class="font-bold text-primary" style="margin-top:5px;">💡 記憶提示：${escapeHtml(q.tip)}</div>
          </div>
          <div style="display:flex; justify-content:flex-end;">
            <button onclick="nextQuizQuestion()" class="btn btn-primary btn-lg">
              ${quizSession.idx + 1 < quizSession.questions.length ? '下一題 →' : '查看成績報告 →'}
            </button>
          </div>
        ` : ''}
      </section>
    </div>
  `;
}

function selectQuizOption(oi) {
  if (!quizSession || quizSession.selected !== null) return;
  const q = quizSession.questions[quizSession.idx];
  quizSession.selected = oi;
  const isCorrect = oi === q.correctIdx;

  if (isCorrect) {
    quizSession.score++;
    quizSession.combo++;
    if (quizSession.combo > quizSession.maxCombo) quizSession.maxCombo = quizSession.combo;
    if (quizSession.combo > state.maxCombo) state.maxCombo = quizSession.combo;
    playTone('good');
    addXp(quizSession.combo >= 3 ? 15 : 10, quizSession.combo >= 3 ? `連擊 x${quizSession.combo}！` : '');
  } else {
    quizSession.combo = 0;
    if (quizSession.hearts !== null) quizSession.hearts = Math.max(0, quizSession.hearts - 1);
    quizSession.wrongInRun.push({
      id: q.id, q: q.q, correctText: q.shuffledOptions[q.correctIdx], explain: q.explain, tip: q.tip
    });
    playTone('bad');
  }
  recordAnswerResult(q.id, isCorrect);
  render();
}

function nextQuizQuestion() {
  if (!quizSession) return;
  if (quizSession.idx + 1 < quizSession.questions.length) {
    quizSession.idx++;
    quizSession.selected = null;
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    quizSession.finished = true;
    const pct = Math.round((quizSession.score / quizSession.questions.length) * 100);
    if (quizSession.mode === 'stage') {
      const stars = pct >= 95 ? 3 : pct >= 80 ? 2 : pct >= 60 ? 1 : 0;
      if (stars > (state.stageStars[quizSession.stageId] || 0)) state.stageStars[quizSession.stageId] = stars;
      if (pct > (state.stageBest[quizSession.stageId] || 0)) state.stageBest[quizSession.stageId] = pct;
      if (stars >= 2) { playTone('win'); addXp(30, '關卡高分通關獎勵！'); }
    } else if (quizSession.mode === 'boss') {
      if (pct > state.bossBest) state.bossBest = pct;
      if (pct >= 80) { playTone('win'); addXp(60, '終極 Boss 戰榮獲狀元級表現！'); }
    }
    saveState();
    render();
  }
}

// -------------------- VIEW 5: MINI-GAMES --------------------
function renderGamesView() {
  if (gameView === 'match' && matchSession) return renderMatchGame();
  if (gameView === 'timeline' && timelineSession) return renderTimelineGame();

  return `
    <div class="stack-lg animate-pop">
      <section class="card card-pad">
        <h2 class="text-lg font-extrabold" style="margin:0;">🧩 互動記憶挑戰館</h2>
        <p class="text-sm text-muted" style="margin:4px 0 0;">透過「配對連連看」與「歷史時序排排看」強化人名、成語、措施與年份的深層記憶，每次通關獲 +45 XP！</p>
      </section>

      <section class="stack-sm">
        <h3 class="text-sm font-extrabold text-primary" style="margin:0;">🔗 歷史配對連連看（4 大主題）</h3>
        <div class="grid-2">
          ${MATCH_ROUNDS.map(r => {
            const won = !!state.gamesWon[r.id];
            return `
              <div class="card card-pad stack-sm" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div class="stack-sm">
                  <div class="row-between">
                    <span class="text-xs font-bold text-primary">配對挑戰・6 組</span>
                    ${won ? '<span class="text-xs font-bold text-success">✓ 已通關</span>' : ''}
                  </div>
                  <h4 class="text-base font-extrabold" style="margin:0;">${r.title}</h4>
                  <p class="text-xs text-muted" style="margin:0;">${r.desc}</p>
                </div>
                <button onclick="startMatchRound('${r.id}')" class="btn btn-primary btn-block">${won ? '再玩一次' : '開始配對 →'}</button>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="stack-sm">
        <h3 class="text-sm font-extrabold text-primary" style="margin:0;">⏳ 歷史時序排排看（3 大脈絡）</h3>
        <div class="grid-3">
          ${TIMELINE_ROUNDS.map(r => {
            const won = !!state.gamesWon[r.id];
            return `
              <div class="card card-pad stack-sm" style="display:flex; flex-direction:column; justify-content:space-between;">
                <div class="stack-sm">
                  <div class="row-between">
                    <span class="text-xs font-bold text-primary">時序排序・6 步</span>
                    ${won ? '<span class="text-xs font-bold text-success">✓ 已通關</span>' : ''}
                  </div>
                  <h4 class="text-sm font-extrabold" style="margin:0;">${r.title}</h4>
                  <p class="text-xs text-muted" style="margin:0;">${r.desc}</p>
                </div>
                <button onclick="startTimelineRound('${r.id}')" class="btn btn-primary btn-block">${won ? '再挑戰一次' : '開始排序 →'}</button>
              </div>
            `;
          }).join('')}
        </div>
      </section>
    </div>
  `;
}

function startMatchRound(roundId) {
  const r = MATCH_ROUNDS.find(x => x.id === roundId);
  matchSession = {
    round: r,
    lefts: shuffle(r.pairs.map((p, idx) => ({ idx, text: p.left }))),
    rights: shuffle(r.pairs.map((p, idx) => ({ idx, text: p.right }))),
    selectedLeft: null, matched: {}, mistakes: 0, wrongPair: null
  };
  gameView = 'match';
  render();
}

function renderMatchGame() {
  const s = matchSession;
  const total = s.round.pairs.length;
  const matchedCount = Object.keys(s.matched).length;
  const allDone = matchedCount === total;

  return `
    <div class="stack-md animate-pop">
      <section class="card card-pad row-between">
        <div>
          <div class="text-xs font-bold text-primary">🔗 歷史配對連連看</div>
          <h2 class="text-base font-extrabold" style="margin:2px 0 0;">${s.round.title}</h2>
        </div>
        <div class="row-wrap text-xs">
          <span>已配對：${matchedCount} / ${total}</span>
          <span class="text-error font-bold">失誤：${s.mistakes}</span>
          <button onclick="gameView='menu'; render();" class="btn btn-sm btn-subtle">返回</button>
        </div>
      </section>

      ${allDone ? `
        <section class="card card-pad tint-success text-center stack-sm" style="padding:30px 20px;">
          <div style="font-size:40px;">🎊</div>
          <h3 class="text-lg font-extrabold" style="margin:0;">完美配對通關！</h3>
          <p class="text-sm text-muted" style="margin:0;">共配對 ${total} 組，失誤次數：${s.mistakes} 次。</p>
          <div class="row-wrap" style="justify-content:center;">
            <button onclick="startMatchRound('${s.round.id}')" class="btn btn-primary">再玩一次</button>
            <button onclick="gameView='menu'; render();" class="btn btn-subtle">回小遊戲選單</button>
          </div>
        </section>
      ` : `
        <div class="text-xs text-muted">玩法：先點左欄任一張卡片，再點右欄對應的正確答案即可配對！</div>
        <div class="grid-match">
          <div class="stack-sm">
            ${s.lefts.map(item => {
              const isMatched = !!s.matched[item.idx];
              const isSel = s.selectedLeft === item.idx;
              const isWrong = s.wrongPair && s.wrongPair.l === item.idx;
              const cls = isMatched ? 'tint-success text-success' : isWrong ? 'tint-error animate-shake' : isSel ? 'btn-primary' : 'card';
              return `<button onclick="pickMatchLeft(${item.idx})" ${isMatched ? 'disabled' : ''} class="${cls}" style="width:100%; min-height:62px; padding:12px; border-radius:14px; text-align:left; font-size:13px; font-weight:700;">${isMatched ? '✓ ' : ''}${escapeHtml(item.text)}</button>`;
            }).join('')}
          </div>
          <div class="stack-sm">
            ${s.rights.map(item => {
              const isMatched = !!s.matched[item.idx];
              const isWrong = s.wrongPair && s.wrongPair.r === item.idx;
              const cls = isMatched ? 'tint-success text-success' : isWrong ? 'tint-error animate-shake' : 'card';
              return `<button onclick="pickMatchRight(${item.idx})" ${isMatched ? 'disabled' : ''} class="${cls}" style="width:100%; min-height:62px; padding:12px; border-radius:14px; text-align:left; font-size:13px;">${isMatched ? '✓ ' : ''}${escapeHtml(item.text)}</button>`;
            }).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

function pickMatchLeft(idx) {
  matchSession.selectedLeft = idx;
  matchSession.wrongPair = null;
  render();
}

function pickMatchRight(idx) {
  if (matchSession.selectedLeft === null) {
    showToast('請先點選左邊的題目卡片！', 'primary');
    return;
  }
  if (matchSession.selectedLeft === idx) {
    matchSession.matched[idx] = true;
    matchSession.selectedLeft = null;
    matchSession.wrongPair = null;
    playTone('good');
    if (Object.keys(matchSession.matched).length === matchSession.round.pairs.length) {
      state.gamesWon[matchSession.round.id] = true;
      playTone('win');
      addXp(45, '配對連連看通關！');
    }
    render();
  } else {
    matchSession.mistakes++;
    matchSession.wrongPair = { l: matchSession.selectedLeft, r: idx };
    playTone('bad');
    render();
  }
}

function startTimelineRound(roundId) {
  const r = TIMELINE_ROUNDS.find(x => x.id === roundId);
  let mixed = shuffle(r.items);
  if (mixed.every((it, i) => it.id === r.items[i].id)) mixed.reverse();
  timelineSession = { round: r, order: mixed, checked: false, allRight: false };
  gameView = 'timeline';
  render();
}

function renderTimelineGame() {
  const s = timelineSession;
  const correctIds = s.round.items.map(x => x.id);

  return `
    <div class="stack-md animate-pop">
      <section class="card card-pad row-between">
        <div>
          <div class="text-xs font-bold text-primary">⏳ 歷史時序排排看</div>
          <h2 class="text-base font-extrabold" style="margin:2px 0 0;">${s.round.title}</h2>
          <div class="text-xs text-muted">${s.round.desc}</div>
        </div>
        <button onclick="gameView='menu'; render();" class="btn btn-sm btn-subtle">返回</button>
      </section>

      <div class="stack-sm">
        ${s.order.map((item, idx) => {
          const ok = s.checked && item.id === correctIds[idx];
          const bad = s.checked && item.id !== correctIds[idx];
          const cls = ok ? 'tint-success' : bad ? 'tint-error' : 'card';
          return `
            <div class="${cls}" style="padding:12px 14px; border-radius:14px; display:flex; align-items:center; gap:12px;">
              <span class="option-letter">${idx + 1}</span>
              <div class="text-sm font-bold" style="flex:1;">${escapeHtml(item.text)}</div>
              <div class="row-wrap" style="gap:4px;">
                <button onclick="moveTimelineItem(${idx}, -1)" ${idx === 0 || s.allRight ? 'disabled' : ''} class="btn btn-sm btn-subtle">↑</button>
                <button onclick="moveTimelineItem(${idx}, 1)" ${idx === s.order.length - 1 || s.allRight ? 'disabled' : ''} class="btn btn-sm btn-subtle">↓</button>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      ${s.allRight ? `
        <section class="tint-success card-pad text-center stack-sm" style="border-radius:16px;">
          <div class="text-base font-extrabold text-success">🎉 時序完全正確！你已掌握這段歷史脈絡！</div>
          <div class="row-wrap" style="justify-content:center;">
            <button onclick="startTimelineRound('${s.round.id}')" class="btn btn-primary">再排一次</button>
            <button onclick="gameView='menu'; render();" class="btn btn-subtle">回小遊戲選單</button>
          </div>
        </section>
      ` : `
        <div class="row-between">
          <span class="text-xs text-muted">${s.checked ? '紅色項目位置尚未正確，用 ↑ ↓ 調整後再核對！' : '由最早發生（1）排到最遲發生（6）'}</span>
          <button onclick="checkTimelineOrder()" class="btn btn-primary btn-lg">核對順序 ✓</button>
        </div>
      `}
    </div>
  `;
}

function moveTimelineItem(idx, delta) {
  const target = idx + delta;
  if (target < 0 || target >= timelineSession.order.length) return;
  const arr = timelineSession.order;
  [arr[idx], arr[target]] = [arr[target], arr[idx]];
  timelineSession.checked = false;
  render();
}

function checkTimelineOrder() {
  const correctIds = timelineSession.round.items.map(x => x.id);
  timelineSession.checked = true;
  const ok = timelineSession.order.every((it, i) => it.id === correctIds[i]);
  timelineSession.allRight = ok;
  if (ok) {
    state.gamesWon[timelineSession.round.id] = true;
    playTone('win');
    addXp(45, '歷史時序排排看全對！');
  } else {
    playTone('bad');
    showToast('有幾步順序還未對，再調整看看！', 'error');
  }
  render();
}

// -------------------- VIEW 6: MISTAKE CLINIC --------------------
function renderMistakesView() {
  const activeIds = getActiveWrongIds();
  const healedIds = getHealedWrongIds();

  const stageCounts = {};
  activeIds.forEach(id => {
    const q = findQuestionById(id);
    if (q) stageCounts[q.stage] = (stageCounts[q.stage] || 0) + 1;
  });
  let weakestStage = null;
  let maxErr = 0;
  Object.entries(stageCounts).forEach(([sid, cnt]) => {
    if (cnt > maxErr) { maxErr = cnt; weakestStage = STAGES.find(s => s.id === Number(sid)); }
  });

  return `
    <div class="stack-lg animate-pop">
      <section class="card card-pad row-between">
        <div class="stack-sm" style="flex:1; min-width:240px;">
          <h2 class="text-lg font-extrabold" style="margin:0;">🏥 錯題重溫診療室</h2>
          <p class="text-xs text-muted" style="margin:0;">凡在任何測驗或引導小檢查答錯的題目皆自動收錄於此。在特訓中<strong>連續答對 2 次</strong>即可成功修復畢業並獲 +25 XP！</p>
          ${weakestStage ? `<div class="text-xs font-bold text-error">📌 診斷建議：目前最需加強 <strong>${weakestStage.code}・${weakestStage.title}</strong>（${maxErr} 條錯題）</div>` : ''}
        </div>
        <div class="row-wrap">
          <button onclick="startMistakeQuiz()" ${activeIds.length === 0 ? 'disabled' : ''} class="btn btn-primary btn-lg">🚑 開始錯題修復特訓 (${activeIds.length})</button>
          ${weakestStage ? `<button onclick="openGuide(${weakestStage.id}, 0)" class="btn btn-subtle btn-lg">重讀弱點關卡</button>` : ''}
        </div>
      </section>

      <section class="stack-sm">
        <h3 class="text-sm font-extrabold text-error" style="margin:0;">待修復錯題（${activeIds.length} 條）</h3>
        ${activeIds.length === 0 ? `
          <div class="card card-pad text-center stack-sm" style="padding:36px 20px;">
            <div style="font-size:34px;">✨</div>
            <div class="text-base font-extrabold">目前沒有待修復的錯題！</div>
            <div class="text-xs text-muted">去「闖關測驗」或「Boss 戰」挑戰自己，任何答錯的題目都會自動出現在這裡讓你反覆重溫。</div>
          </div>
        ` : activeIds.map(qid => {
          const q = findQuestionById(qid);
          if (!q) return '';
          const info = state.wrongBank[qid];
          return `
            <article class="card card-pad stack-sm">
              <div class="row-between text-xs">
                <span class="tag tint-error text-error">第${q.stage}關・曾錯 ${info.count} 次</span>
                <div class="row-wrap">
                  <span class="text-warning font-bold">修復進度：連對 ${info.streak || 0}/2</span>
                  <button onclick="markWrongMastered('${qid}')" class="btn btn-sm btn-subtle">標記已掌握</button>
                </div>
              </div>
              <div class="text-sm font-extrabold">${escapeHtml(q.q)}</div>
              <div class="tint-success" style="padding:12px 14px; border-radius:12px; font-size:13px;">
                <div class="font-bold text-success">正確答案：${escapeHtml(q.options[q.answer])}</div>
                <div style="margin-top:3px;">${escapeHtml(q.explain)}</div>
                <div class="text-primary font-bold" style="margin-top:4px;">💡 ${escapeHtml(q.tip)}</div>
              </div>
            </article>
          `;
        }).join('')}
      </section>

      ${healedIds.length > 0 ? `
        <section class="stack-sm">
          <h3 class="text-sm font-extrabold text-success" style="margin:0;">✅ 已修復畢業紀錄（${healedIds.length} 條）</h3>
          ${healedIds.map(qid => {
            const q = findQuestionById(qid);
            if (!q) return '';
            return `
              <div class="subtle-box row-between" style="padding:11px 14px; font-size:13px;">
                <div style="flex:1; min-width:0;"><strong class="text-success">[第${q.stage}關]</strong> ${escapeHtml(q.q)}</div>
                <button onclick="reopenWrong('${qid}')" class="btn btn-sm btn-subtle">再加入重溫</button>
              </div>
            `;
          }).join('')}
        </section>
      ` : ''}
    </div>
  `;
}

function markWrongMastered(qid) {
  if (state.wrongBank[qid]) {
    state.wrongBank[qid].mastered = true;
    playTone('good');
    saveState();
    render();
  }
}

function reopenWrong(qid) {
  if (state.wrongBank[qid]) {
    state.wrongBank[qid].mastered = false;
    state.wrongBank[qid].streak = 0;
    saveState();
    render();
  }
}

// =========================================================================
// 5. BOOTSTRAP
// =========================================================================
initTheme();
rebuildFlashcardQueue();
updateHud();
render();
initCloud();
