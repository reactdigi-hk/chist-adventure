// 中史大冒險 — 互動遊戲引擎 ＋ 語音朗讀 ＋ 專注計時器 ＋ 重溫提醒 ＋ 正向教育 ＋ Supabase 雲端同步

const STORAGE_KEY = 'chist_adventure_v2';
const CLOUD_CREDS_KEY = 'chist_cloud_profile_v1';
const THEME_KEY = 'chist_theme_v1';
const FONT_SIZE_KEY = 'chist_font_size_v1';
const SPEECH_PREFS_KEY = 'chist_speech_prefs_v1';

const AVATARS = [
  { id: 'owl', icon: '🦉', name: '博學貓頭鷹', cheer: '慢慢讀、聽多兩次，知識就會自動印入腦海！' },
  { id: 'panda', icon: '🐼', name: '專注小熊貓', cheer: '每日專注 15 分鐘，輕鬆又冇壓力，你一定做到！' },
  { id: 'dragon', icon: '🐲', name: '歷史小神龍', cheer: '每一條錯題都係升級經驗值，越練越強！' },
  { id: 'hero', icon: '🥷', name: '俠義小劍客', cheer: '用口訣配閃卡，一齊闖破春秋戰國到兩漢六大關！' },
  { id: 'scholar', icon: '🧑‍🎓', name: '未來小狀元', cheer: '你今日肯打開溫習，已經贏過尋日嘅自己啦！' }
];

const PRAISE_CORRECT = [
  '好叻呀！你的大腦成功把這條重點牢牢記住了！🌟',
  '思路好清晰！繼續保持這份專注力！✨',
  '太棒了！你又向「中史狀元」邁進一大步！🏆',
  '精準命中！記憶口訣發揮威力啦！💡',
  '答得漂亮！每一次答對都在強化長期記憶！🚀'
];

const PRAISE_GROWTH_WRONG = [
  '太好了！提早發現一個考試陷阱，現在記住就唔會喺真正考試扣分啦！💡',
  '唔緊要！答錯反而記得更深，大腦正在幫你加固這條記憶路徑！💪',
  '每個狀元都係從錯題練出嚟嘅！已自動收入診療室，下次一定滿分！🌱',
  '好發現！看一遍解析再按「🔊 聽解析」，很快就會完全記熟！🎧'
];

const DAILY_QUOTES = [
  '「每日溫 15 分鐘，比考前通宵溫 3 小時記得更實、更輕鬆！」',
  '「答錯唔代表唔識，而係大腦話你知：『呢度加多一次記號就掂啦！』」',
  '「邊睇邊聽語音朗讀，視覺＋聽覺雙重記憶，效率倍增！」',
  '「唔使一次記晒全部，今日只要比尋日多記熟 3 個重點就係大勝利！」',
  '「重複就係記憶之母，用閃卡同錯題診療室，越溫越順手！」'
];

function getTodayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const defaultState = () => ({
  xp: 0,
  soundOn: true,
  avatarId: 'owl',
  checkedDays: {},
  guidedDone: {},
  stageStars: {},
  stageBest: {},
  stageLastStudied: {},      // { 1: timestamp, ... } for forgetting-curve reminders
  flashStatus: {},
  wrongBank: {},
  gamesWon: {},
  maxCombo: 0,
  bossBest: 0,
  badges: {},
  streakDays: 1,
  lastVisitDate: getTodayStr(),
  totalFocusMins: 0,
  daily: {
    date: getTodayStr(),
    guidedOrAudio: 0,
    cardsOrRight: 0,
    focusMins: 0,
    healedToday: 0,
    chestClaimed: false
  },
  reminderTime: '20:00',
  onboarded: false,
  tipsSeen: {}
});

let state = loadState();
let cloudCreds = loadCloudCreds();
let cloudStatus = { checked: false, enabled: false, syncing: false, lastSyncedAt: null, error: null };
let syncTimer = null;

let fontSize = loadFontSize();
let speechPrefs = loadSpeechPrefs(); // { lang: 'zh-HK', rate: 1.2, voice: 'narrator', autoRead: false }
let isSpeaking = false;

// Focus Timer transient state
let timerState = {
  active: false,
  running: false,
  totalSec: 15 * 60,
  remainingSec: 15 * 60,
  intervalId: null,
  elapsedSec: 0
};

let currentTab = 'map';
let selectedMapStageId = null;
let mapViewMode = 'trail'; // 'trail' | 'list'
let showMoreHomeTools = false;
let guideStageId = 1;
let guideStepIdx = 0;
let maskKeywords = false;
let guideCheckAnswered = {};
let dialogueVisibleCount = {}; // { "1_0": 2 }
let dialogueDramaState = { stepKey: null, lineIdx: -1, playing: false };

let fcStageFilter = 'all';
let fcOnlyUnmastered = false;
let fcQueue = [];
let fcIdx = 0;
let fcFlipped = false;

let quizSession = null;
let gameView = 'menu';
let matchSession = null;
let timelineSession = null;

// Modals: null | 'onboarding' | 'stage' | 'heroes' | 'cloud' | 'tools'
let activeModal = null;
let onboardingStep = 0;
let cloudModalTab = 'account'; // 'account' | 'leaderboard'
let toolsModalTab = 'speech'; // 'display' | 'timer' | 'speech' | 'reminder' | 'companion'
let leaderboardCache = null;
let leaderboardLoading = false;

// =========================================================================
// 1. PERSISTENCE, STREAK, FONT SIZE, THEME & AUDIO
// =========================================================================

function ensureDailyAndStreak(st) {
  const today = getTodayStr();
  if (!st.daily || st.daily.date !== today) {
    st.daily = { date: today, guidedOrAudio: 0, cardsOrRight: 0, focusMins: 0, healedToday: 0, chestClaimed: false };
  }
  if (!st.stageLastStudied) st.stageLastStudied = {};
  if (!st.avatarId) st.avatarId = 'owl';
  if (!st.reminderTime) st.reminderTime = '20:00';
  if (!st.tipsSeen) st.tipsSeen = {};
  if (typeof st.onboarded !== 'boolean') st.onboarded = false;

  if (st.lastVisitDate && st.lastVisitDate !== today) {
    const prev = new Date(st.lastVisitDate + 'T00:00:00');
    const now = new Date(today + 'T00:00:00');
    const diffDays = Math.round((now - prev) / 86400000);
    if (diffDays === 1) st.streakDays = (st.streakDays || 1) + 1;
    else if (diffDays > 1) st.streakDays = 1;
    st.lastVisitDate = today;
  } else if (!st.lastVisitDate) {
    st.lastVisitDate = today;
    st.streakDays = st.streakDays || 1;
  }
  return st;
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return ensureDailyAndStreak(defaultState());
    return ensureDailyAndStreak({ ...defaultState(), ...JSON.parse(raw) });
  } catch (e) {
    return ensureDailyAndStreak(defaultState());
  }
}

function loadFontSize() {
  try {
    const v = localStorage.getItem(FONT_SIZE_KEY);
    return (v === 'normal' || v === 'large' || v === 'xlarge') ? v : 'large';
  } catch (e) {
    return 'large';
  }
}

function setFontSize(size) {
  fontSize = size;
  document.documentElement.setAttribute('data-font-size', size);
  try { localStorage.setItem(FONT_SIZE_KEY, size); } catch (e) {}
  updateHud();
  if (activeModal === 'tools') renderModal();
  const label = size === 'xlarge' ? '特大字體' : size === 'large' ? '大字體' : '標準字體';
  showToast(`已切換至「${label}」`, 'primary');
}

const SPEECH_RATE_STEPS = [0.9, 1.2, 1.4, 1.6, 1.8];

function loadSpeechPrefs() {
  try {
    const raw = localStorage.getItem(SPEECH_PREFS_KEY);
    if (!raw) return { lang: 'zh-HK', rate: 1.2, voice: 'narrator', autoRead: false, v: 2 };
    const parsed = JSON.parse(raw);
    const merged = { lang: 'zh-HK', rate: 1.2, voice: 'narrator', autoRead: false, ...parsed };
    if (!parsed.v || parsed.v < 2) {
      if (!parsed.rate || Number(parsed.rate) <= 1.0) merged.rate = 1.2;
      merged.v = 2;
      localStorage.setItem(SPEECH_PREFS_KEY, JSON.stringify(merged));
    }
    return merged;
  } catch (e) {
    return { lang: 'zh-HK', rate: 1.2, voice: 'narrator', autoRead: false, v: 2 };
  }
}

function saveSpeechPrefs() {
  try { localStorage.setItem(SPEECH_PREFS_KEY, JSON.stringify(speechPrefs)); } catch (e) {}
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
  ensureDailyAndStreak(state);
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
  document.documentElement.setAttribute('data-font-size', fontSize);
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
  if (activeModal === 'tools') renderModal();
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
  if (activeModal === 'tools') renderModal();
}

function launchConfetti() {
  const colors = ['#f59e0b', '#16a34a', '#dc2626', '#2563eb', '#eab308'];
  for (let i = 0; i < 24; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = `${Math.random() * 96 + 2}vw`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 2200);
  }
}

// =========================================================================
// 2. WEB SPEECH API — 真人語音朗讀（廣東話 / 普通話 ＋ 語速控制）
// =========================================================================

function cleanForSpeech(raw) {
  return String(raw || '')
    .replace(/\{\{([^}]+)\}\}/g, '$1')
    .replace(/[【】「」『』《》①②③④⑤⑥]/g, '，')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/→/g, '，接著')
    .replace(/，+/g, '，')
    .replace(/^[，、。\s]+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function getVoiceMeta(voiceKey) {
  const key = voiceKey || speechPrefs.voice || 'narrator';
  if (typeof VOICE_PROFILE_META !== 'undefined' && VOICE_PROFILE_META[key]) {
    return VOICE_PROFILE_META[key];
  }
  return { id: 'narrator', icon: '🎙️', label: '中史男聲旁白', desc: '清晰有力', webPitch: 0.92 };
}

function pickBestVoice(targetLang, voiceKey = 'narrator') {
  if (!('speechSynthesis' in window)) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  if (!voices.length) return null;
  const wantMale = voiceKey !== 'youth';
  const maleRe = /wanlung|danny|yunjian|yunyang|yunjhe|yunxi|kangkang|male|man|男/i;
  const hkRe = /cantonese|zh-hk|zh_hk|yue/i;
  const zhRe = /^zh/i;

  const pool = targetLang === 'zh-HK'
    ? voices.filter(v => hkRe.test(`${v.name} ${v.lang}`))
    : voices.filter(v => /zh-tw|zh-cn|mandarin|putonghua/i.test(`${v.name} ${v.lang}`));

  if (wantMale) {
    const maleInPool = pool.find(v => maleRe.test(v.name));
    if (maleInPool) return maleInPool;
    const anyZhMale = voices.find(v => zhRe.test(v.lang) && maleRe.test(v.name));
    if (anyZhMale) return anyZhMale;
  }
  if (pool.length) return pool[0];
  return voices.find(v => zhRe.test(v.lang)) || null;
}

const ttsAudio = typeof Audio !== 'undefined' ? new Audio() : null;
if (ttsAudio) {
  ttsAudio.preload = 'none';
  try { ttsAudio.playsInline = true; } catch (e) {}
}
let speechRunToken = 0;
let ttsLoadTimer = null;

function clearTtsLoadTimer() {
  if (ttsLoadTimer) {
    clearTimeout(ttsLoadTimer);
    ttsLoadTimer = null;
  }
}

function updateSpeechStrip(visible, snippet = '', voiceBadge = '') {
  const strip = document.getElementById('speech-strip');
  const voiceEl = document.getElementById('speech-strip-voice');
  const txt = document.getElementById('speech-strip-text');
  const speedBtn = document.getElementById('speech-strip-speed');
  if (!strip) return;
  strip.style.display = visible ? 'block' : 'none';
  if (voiceEl && voiceBadge) voiceEl.textContent = voiceBadge;
  if (speedBtn) speedBtn.textContent = `⚡ ${speechPrefs.rate}x`;
  if (txt && snippet) {
    const langTag = speechPrefs.lang === 'zh-HK' ? '廣東話' : '普通話';
    txt.textContent = `（${langTag}）${snippet}`;
  }
}

function splitSpeechChunks(text, maxLen = 155) {
  const cleaned = cleanForSpeech(text);
  if (!cleaned) return [];
  const rawParts = cleaned.split(/(?<=[。！？；\n])/).map(s => s.trim()).filter(Boolean);
  const chunks = [];
  let buf = '';
  for (const part of rawParts) {
    if ((buf + part).length <= maxLen) {
      buf += part;
    } else {
      if (buf) chunks.push(buf);
      if (part.length <= maxLen) {
        buf = part;
      } else {
        for (let i = 0; i < part.length; i += maxLen) {
          chunks.push(part.slice(i, i + maxLen));
        }
        buf = '';
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function stopSpeech(showNotice = false) {
  speechRunToken++;
  clearTtsLoadTimer();
  const wasDrama = dialogueDramaState.playing || dialogueDramaState.lineIdx >= 0;
  dialogueDramaState = { stepKey: null, lineIdx: -1, playing: false };
  if (ttsAudio) {
    try {
      ttsAudio.onplaying = null;
      ttsAudio.onended = null;
      ttsAudio.onerror = null;
      ttsAudio.pause();
      ttsAudio.removeAttribute('src');
    } catch (e) {}
  }
  try {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  } catch (e) {}
  window.__activeUtterance = null;
  isSpeaking = false;
  updateSpeechStrip(false);
  if (wasDrama && currentTab === 'guide') render();
  if (showNotice) showToast('⏹️ 已停止語音朗讀', 'primary');
}

function speakChunkWebSpeech(chunk, voiceOpts, token, done) {
  if (!('speechSynthesis' in window)) { done(false); return; }
  const runSpeak = () => {
    if (token !== speechRunToken) { done(false); return; }
    try { window.speechSynthesis.resume(); } catch (e) {}
    const utter = new SpeechSynthesisUtterance(chunk);
    const voice = pickBestVoice(speechPrefs.lang, voiceOpts.voice);
    if (voice) {
      utter.voice = voice;
      utter.lang = voice.lang;
    } else {
      utter.lang = speechPrefs.lang;
    }
    utter.rate = Math.min(2.0, Math.max(0.75, speechPrefs.rate));
    utter.pitch = voiceOpts.pitch;
    window.__activeUtterance = utter;

    let finished = false;
    const finish = (ok) => {
      if (finished) return;
      finished = true;
      window.__activeUtterance = null;
      done(ok);
    };
    utter.onend = () => finish(true);
    utter.onerror = () => finish(false);
    try {
      window.speechSynthesis.speak(utter);
    } catch (e) {
      finish(false);
    }
  };

  if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
    try { window.speechSynthesis.cancel(); } catch (e) {}
    setTimeout(runSpeak, 90);
  } else {
    runSpeak();
  }
}

function speakChunkHybrid(chunk, voiceOpts, token, done) {
  if (token !== speechRunToken) { done(false); return; }
  updateSpeechStrip(true, chunk, voiceOpts.badge);

  if (!ttsAudio) {
    speakChunkWebSpeech(chunk, voiceOpts, token, done);
    return;
  }

  const url = `/api/tts?lang=${encodeURIComponent(speechPrefs.lang)}&voice=${encodeURIComponent(voiceOpts.voice)}&rate=${encodeURIComponent(speechPrefs.rate)}&text=${encodeURIComponent(chunk)}`;
  let settled = false;
  const fallback = () => {
    if (settled) return;
    settled = true;
    clearTtsLoadTimer();
    ttsAudio.onplaying = null;
    ttsAudio.onended = null;
    ttsAudio.onerror = null;
    try { ttsAudio.pause(); } catch (e) {}
    if (token !== speechRunToken) { done(false); return; }
    speakChunkWebSpeech(chunk, voiceOpts, token, done);
  };

  clearTtsLoadTimer();
  ttsLoadTimer = setTimeout(() => {
    if (!settled && ttsAudio.paused) fallback();
  }, 8500);

  ttsAudio.onplaying = () => {
    clearTtsLoadTimer();
  };
  ttsAudio.onended = () => {
    if (settled) return;
    settled = true;
    clearTtsLoadTimer();
    done(true);
  };
  ttsAudio.onerror = fallback;
  ttsAudio.src = url;
  // Server-side Edge Neural TTS natively synthesizes at speechPrefs.rate (clear fast speech without pitch distortion)
  try {
    ttsAudio.playbackRate = 1.0;
  } catch (e) {}

  const playPromise = ttsAudio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => fallback());
  }
}

function speakText(rawText, optsOrPitch = null, onDone = null) {
  const chunks = splitSpeechChunks(rawText, 155);
  if (!chunks.length) { if (onDone) onDone(true); return; }

  const opts = (optsOrPitch && typeof optsOrPitch === 'object') ? optsOrPitch : {};
  const voiceKey = opts.voice || speechPrefs.voice || 'narrator';
  const meta = getVoiceMeta(voiceKey);
  const pitch = typeof opts.pitch === 'number'
    ? opts.pitch
    : (typeof optsOrPitch === 'number' ? optsOrPitch : meta.webPitch);
  const badge = opts.speaker
    ? `${meta.icon} ${opts.speaker}（${meta.label}）`
    : `${meta.icon} ${meta.label}`;
  const voiceOpts = { voice: voiceKey, pitch, badge };

  // Cancel any previous playback without resetting dialogueDramaState if called from drama
  speechRunToken++;
  clearTtsLoadTimer();
  const token = speechRunToken;
  if (ttsAudio) {
    try { ttsAudio.pause(); } catch (e) {}
  }
  try {
    if ('speechSynthesis' in window && (window.speechSynthesis.speaking || window.speechSynthesis.pending)) {
      window.speechSynthesis.cancel();
    }
  } catch (e) {}

  isSpeaking = true;
  state.daily.guidedOrAudio = (state.daily.guidedOrAudio || 0) + 1;
  saveState();

  const playIdx = (i) => {
    if (token !== speechRunToken) {
      isSpeaking = false;
      if (onDone) onDone(false);
      return;
    }
    if (i >= chunks.length) {
      isSpeaking = false;
      updateSpeechStrip(false);
      if (onDone) onDone(true);
      return;
    }
    speakChunkHybrid(chunks[i], voiceOpts, token, (ok) => {
      if (token !== speechRunToken) return;
      if (ok) {
        playIdx(i + 1);
      } else {
        isSpeaking = false;
        updateSpeechStrip(false);
        showToast('🔇 裝置暫未能播放聲音，請檢查手機靜音鍵或改用 Safari / Chrome 瀏覽器', 'error');
        if (onDone) onDone(false);
      }
    });
  };
  playIdx(0);
}

function getDialogue(stepKey) {
  return (typeof STEP_DIALOGUES !== 'undefined' && STEP_DIALOGUES[stepKey]) ? STEP_DIALOGUES[stepKey] : null;
}

function getDialogueCount(stepKey) {
  const dlg = getDialogue(stepKey);
  if (!dlg) return 0;
  if (dialogueVisibleCount[stepKey] === undefined) {
    dialogueVisibleCount[stepKey] = Math.min(2, dlg.lines.length);
  }
  return dialogueVisibleCount[stepKey];
}

function nextDialogueLine(stepKey) {
  const dlg = getDialogue(stepKey);
  if (!dlg) return;
  const cur = getDialogueCount(stepKey);
  const next = Math.min(dlg.lines.length, cur + 1);
  dialogueVisibleCount[stepKey] = next;
  playTone('good');
  if (next === dlg.lines.length) {
    if (!state.dialogueDone) state.dialogueDone = {};
    if (!state.dialogueDone[stepKey]) {
      state.dialogueDone[stepKey] = true;
      state.daily.guidedOrAudio = (state.daily.guidedOrAudio || 0) + 1;
      addXp(10, '睇完一場穿越小劇場！更易明啦！');
    }
  }
  render();
}

function expandAllDialogue(stepKey) {
  const dlg = getDialogue(stepKey);
  if (!dlg) return;
  dialogueVisibleCount[stepKey] = dlg.lines.length;
  if (!state.dialogueDone) state.dialogueDone = {};
  if (!state.dialogueDone[stepKey]) {
    state.dialogueDone[stepKey] = true;
    state.daily.guidedOrAudio = (state.daily.guidedOrAudio || 0) + 1;
    addXp(10, '完成閱讀穿越小劇場！');
  }
  render();
}

function speakDialogueLine(stepKey, lineIdx) {
  const dlg = getDialogue(stepKey);
  const ln = dlg && dlg.lines[lineIdx];
  if (!ln) return;
  const hero = getSpeakerHero(ln.speaker);
  stopSpeech(false);
  dialogueDramaState = { stepKey, lineIdx, playing: false };
  render();
  speakText(ln.text, { voice: hero.voice || 'general', speaker: ln.speaker }, () => {
    if (dialogueDramaState.stepKey === stepKey && dialogueDramaState.lineIdx === lineIdx && !dialogueDramaState.playing) {
      dialogueDramaState = { stepKey: null, lineIdx: -1, playing: false };
      if (currentTab === 'guide') render();
    }
  });
}

function playDialogueDrama(stepKey) {
  const dlg = getDialogue(stepKey);
  if (!dlg || !dlg.lines.length) return;
  stopSpeech(false);
  dialogueDramaState = { stepKey, lineIdx: 0, playing: true };
  showToast('🎬 正在以多位中史英雄聲線播放廣播劇！（頂部可一鍵加速或停止）', 'primary');

  const playNext = (idx) => {
    if (!dialogueDramaState.playing || dialogueDramaState.stepKey !== stepKey) return;
    if (idx >= dlg.lines.length) {
      dialogueDramaState = { stepKey: null, lineIdx: -1, playing: false };
      updateSpeechStrip(false);
      if (!state.dialogueDone) state.dialogueDone = {};
      if (!state.dialogueDone[stepKey]) {
        state.dialogueDone[stepKey] = true;
        addXp(10, '聽完整場穿越小劇場！記憶加倍！');
      }
      if (currentTab === 'guide') render();
      return;
    }
    dialogueVisibleCount[stepKey] = Math.max(getDialogueCount(stepKey), idx + 1);
    dialogueDramaState = { stepKey, lineIdx: idx, playing: true };
    if (currentTab === 'guide') render();
    const ln = dlg.lines[idx];
    const hero = getSpeakerHero(ln.speaker);
    speakText(ln.text, { voice: hero.voice || 'general', speaker: ln.speaker }, (ok) => {
      if (ok && dialogueDramaState.playing && dialogueDramaState.stepKey === stepKey) {
        setTimeout(() => playNext(idx + 1), 120);
      } else {
        dialogueDramaState = { stepKey: null, lineIdx: -1, playing: false };
        updateSpeechStrip(false);
        if (currentTab === 'guide') render();
      }
    });
  };
  playNext(0);
}

function speakDailyQuote() {
  const quoteIdx = new Date().getDate() % DAILY_QUOTES.length;
  speakText(DAILY_QUOTES[quoteIdx]);
}

function speakGuidePoint(stageId, stepIdx, pointIdx) {
  const stage = STAGES.find(s => s.id === stageId);
  const step = stage && stage.steps[stepIdx];
  if (!step) return;
  if (pointIdx === 'all') {
    const full = `${stage.title}。${step.title}。記憶口訣：${step.mnemonic}。` +
      step.points.join('。') + `。考試重點提醒：${step.trap}`;
    speakText(full);
    showToast('🔊 正在朗讀本步完整要點與口訣（點擊「⏹️ 停止」可暫停）', 'primary');
  } else if (pointIdx === 'mnemonic') {
    speakText(`記憶口訣：${step.mnemonic}`);
  } else if (pointIdx === 'trap') {
    speakText(`考試重點提醒：${step.trap}`);
  } else if (pointIdx === 'explain') {
    speakText(`解析：${step.check.explain}`);
  } else if (pointIdx === 'check') {
    speakText(step.check.q + '。選項：' + step.check.options.map((o, i) => `${['A','B','C','D'][i]}，${o}`).join('；'));
  } else {
    speakText(step.points[pointIdx]);
  }
}

function speakFlashcard(side) {
  const card = fcQueue[fcIdx];
  if (!card) return;
  if (side === 'front') speakText(`${card.front}。提示：${card.hint}`);
  else speakText(`標準要點答案：${card.back}。記憶提示：${card.hint}`);
}

function speakCurrentQuiz(part) {
  if (!quizSession) return;
  const q = quizSession.questions[quizSession.idx];
  if (!q) return;
  if (part === 'q') {
    const opts = q.shuffledOptions.map((o, i) => `${['A','B','C','D'][i]}，${o}`).join('；');
    speakText(`${q.q}。選項：${opts}`);
  } else {
    speakText(`正確答案是：${q.shuffledOptions[q.correctIdx]}。解析：${q.explain}。記憶提示：${q.tip}`);
  }
}

function speakMistake(qid) {
  const q = findQuestionById(qid);
  if (!q) return;
  speakText(`題目：${q.q}。正確答案：${q.options[q.answer]}。解析：${q.explain}。記憶提示：${q.tip}`);
}

function setSpeechLang(lang) {
  speechPrefs.lang = lang;
  saveSpeechPrefs();
  renderModal();
  speakText(lang === 'zh-HK' ? '你好！依家會用香港中史英雄男聲陪你溫習，加油！' : '你好！現在會用普通話中史英雄男聲陪你溫習，加油！');
}

function setSpeechRate(rate, silent = false) {
  speechPrefs.rate = Number(rate);
  saveSpeechPrefs();
  const speedBtn = document.getElementById('speech-strip-speed');
  if (speedBtn) speedBtn.textContent = `⚡ ${speechPrefs.rate}x`;
  if (activeModal === 'tools' || activeModal === 'onboarding') renderModal();
  if (currentTab === 'guide') render();
  if (!silent) showToast(`⚡ 語速已調至 ${speechPrefs.rate}x`, 'primary');
}

function cycleSpeechRate() {
  const idx = SPEECH_RATE_STEPS.findIndex(r => Math.abs(r - Number(speechPrefs.rate)) < 0.06);
  const nextRate = SPEECH_RATE_STEPS[(idx + 1) % SPEECH_RATE_STEPS.length];
  setSpeechRate(nextRate, false);
}

function setSpeechVoice(voiceKey) {
  speechPrefs.voice = voiceKey;
  saveSpeechPrefs();
  renderModal();
  const meta = getVoiceMeta(voiceKey);
  const sampleMap = {
    emperor:  '朕統一六國，書同文、車同軌！今日陪你極速記熟大秦中史！',
    warlord:  '力拔山兮氣蓋世！鉅鹿之戰破釜沉舟，跟我一齊熱血衝關！',
    sage:     '有教無類，溫故而知新！每日十五分鐘，中史要點自然融會貫通。',
    general:  '背水一戰，出奇制勝！讓我幫你將每個考試重點牢牢刻入腦海！',
    leader:   '哈哈！從善如流、廣納賢才，今日溫習輕鬆過關無難度！',
    narrator: '歡迎嚟到中史大冒險！英雄男聲陪你輕鬆記熟所有重點！'
  };
  speakText(sampleMap[voiceKey] || sampleMap.narrator, { voice: voiceKey });
}

function toggleAutoRead() {
  speechPrefs.autoRead = !speechPrefs.autoRead;
  saveSpeechPrefs();
  renderModal();
}

// =========================================================================
// 3. FOCUS STUDY TIMER (專注溫習計時器)
// =========================================================================

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function updateTimerStrip() {
  const strip = document.getElementById('timer-strip');
  const clockEl = document.getElementById('timer-strip-clock');
  const statusEl = document.getElementById('timer-strip-status');
  const toggleBtn = document.getElementById('timer-strip-toggle');
  const openBtn = document.getElementById('btn-timer-open');

  if (!timerState.active) {
    if (strip) strip.style.display = 'none';
    if (openBtn) {
      openBtn.innerHTML = '⏱️ <span class="hide-xs">計時</span>';
      openBtn.className = 'btn btn-sm btn-subtle';
    }
    return;
  }
  if (strip) strip.style.display = 'block';
  if (clockEl) clockEl.textContent = formatClock(timerState.remainingSec);
  if (statusEl) statusEl.textContent = timerState.running ? '專注中・做得好！' : '已暫停（準備好可繼續）';
  if (toggleBtn) toggleBtn.textContent = timerState.running ? '暫停' : '繼續';
  if (openBtn) {
    openBtn.textContent = `⏱️ ${formatClock(timerState.remainingSec)}`;
    openBtn.className = 'btn btn-sm btn-warning';
  }
}

function startFocusTimer(minutes) {
  stopFocusTimer(true);
  timerState.active = true;
  timerState.running = true;
  timerState.totalSec = minutes * 60;
  timerState.remainingSec = minutes * 60;
  timerState.elapsedSec = 0;

  timerState.intervalId = setInterval(() => {
    if (!timerState.running) return;
    timerState.remainingSec--;
    timerState.elapsedSec++;

    // Record every full focused minute
    if (timerState.elapsedSec % 60 === 0) {
      state.totalFocusMins = (state.totalFocusMins || 0) + 1;
      state.daily.focusMins = (state.daily.focusMins || 0) + 1;
      saveState();
    }

    if (timerState.remainingSec <= 0) {
      const doneMins = Math.round(timerState.totalSec / 60);
      stopFocusTimer(true);
      const rewardXp = doneMins >= 25 ? 60 : doneMins >= 20 ? 50 : doneMins >= 15 ? 35 : doneMins >= 10 ? 25 : 15;
      playTone('win');
      launchConfetti();
      addXp(rewardXp, `專注溫習完成 ${doneMins} 分鐘！太棒了！`);
      showToast(`🎉 你剛剛專注溫習了 ${doneMins} 分鐘！休息一下喝口水吧！`, 'success');
      if ('Notification' in window && Notification.permission === 'granted') {
        try { new Notification('🎉 中史大冒險：專注目標達成！', { body: `太棒了！你專注了 ${doneMins} 分鐘，獲得 +${rewardXp} XP！` }); } catch (e) {}
      }
      render();
      return;
    }
    updateTimerStrip();
  }, 1000);

  playTone('good');
  closeAllModals();
  updateTimerStrip();
  showToast(`⏱️ 已啟動 ${minutes} 分鐘專注計時！全心投入，完成即獎 XP！`, 'primary');
}

function toggleFocusTimer() {
  if (!timerState.active) return;
  timerState.running = !timerState.running;
  updateTimerStrip();
}

function stopFocusTimer(silent = false) {
  if (timerState.intervalId) clearInterval(timerState.intervalId);
  timerState.intervalId = null;
  timerState.active = false;
  timerState.running = false;
  updateTimerStrip();
  if (!silent) showToast('已結束今次專注計時，剛才的專注分鐘已為你保留！', 'primary');
}

// =========================================================================
// 4. REMINDERS (遺忘曲線重溫偵測 + .ics 日曆提醒 + 家長正向召喚短訊)
// =========================================================================

function getDueReviewStages() {
  const now = Date.now();
  const due = [];
  for (const s of STAGES) {
    const last = state.stageLastStudied[s.id];
    const stars = state.stageStars[s.id] || 0;
    if (!last) continue;
    const hours = (now - last) / 3600000;
    if ((stars < 3 && hours >= 20) || hours >= 72) {
      due.push({ stage: s, daysAgo: Math.max(1, Math.round(hours / 24)) });
    }
  }
  return due;
}

function setReminderTime(val) {
  state.reminderTime = val || '20:00';
  saveState();
  if (activeModal === 'tools') renderModal();
}

function downloadIcsReminder() {
  const [hh, mm] = (state.reminderTime || '20:00').split(':').map(n => parseInt(n, 10) || 0);
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), hh, mm, 0);
  if (start <= now) start.setDate(start.getDate() + 1);
  const end = new Date(start.getTime() + 15 * 60000);

  const fmt = (d) =>
    `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}00`;

  const shareUrl = getShareUrl();
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Chist Adventure//Study Reminder//ZH',
    'BEGIN:VEVENT',
    `UID:chist-adventure-daily-${Date.now()}@vercel.app`,
    `DTSTAMP:${fmt(new Date())}Z`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    'RRULE:FREQ=DAILY;COUNT=30',
    'SUMMARY:📚 中史大冒險：每日 15 分鐘輕鬆闖關',
    `DESCRIPTION:今日只需要專注 15 分鐘，聽聽口訣、清一清錯題就可以升級賺 XP 啦！打開連結：${shareUrl}`,
    `URL:${shareUrl}`,
    'BEGIN:VALARM',
    'TRIGGER:-PT5M',
    'ACTION:DISPLAY',
    'DESCRIPTION:5 分鐘後開始今日 15 分鐘中史闖關，加油！',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = '中史大冒險_每日溫習提醒.ics';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
  playTone('good');
  showToast('📅 已下載每日日曆提醒檔！打開即可加入 iPhone / iPad / Google 日曆', 'success');
}

function requestBrowserNotification() {
  if (!('Notification' in window)) {
    showToast('此瀏覽器不支援網頁推送，建議使用上方的「一鍵加入手機日曆 (.ics)」最穩定！', 'error');
    return;
  }
  Notification.requestPermission().then(perm => {
    if (perm === 'granted') {
      new Notification('📚 中史大冒險提醒已開啟！', { body: '專注計時完成時會自動通知你領取 XP 獎勵！' });
      showToast('🔔 已開啟瀏覽器提醒通知！', 'success');
    } else {
      showToast('未允許瀏覽器通知，可使用上方「加入日曆提醒」功能', 'error');
    }
  });
}

function getShareUrl() {
  const base = `${window.location.origin}${window.location.pathname}`;
  return cloudCreds && cloudCreds.code ? `${base}?code=${encodeURIComponent(cloudCreds.code)}` : base;
}

function copyParentReminderMsg() {
  const rk = getRankInfo(state.xp).rank;
  const wrongCnt = getActiveWrongIds().length;
  const url = getShareUrl();
  const msg = `🌟 中史大冒險今日小挑戰！\n你已經係「${rk.badge} ${rk.name}」（累積 ${state.xp} XP，連續第 ${state.streakDays} 日 🔥）啦！\n今日只需開計時器專注 15 分鐘${wrongCnt > 0 ? `，順便修復 ${wrongCnt} 條錯題` : '，聽下口訣同做幾張閃卡'}，就可以領今日堅持寶箱 +50 XP！加油 💪\n👉 ${url}`;
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(msg).then(() => showToast('💬 已複製正向鼓勵短訊！可直接貼去 WhatsApp 給小朋友', 'success'));
  } else {
    prompt('請複製以下正向鼓勵短訊：', msg);
  }
}

function selectAvatar(id) {
  state.avatarId = id;
  playTone('good');
  saveState();
  render();
  if (activeModal === 'tools') renderModal();
  const av = AVATARS.find(a => a.id === id);
  if (av) showToast(`${av.icon} 「${av.name}」加入陪你溫習！`, 'success');
}

function claimDailyChest() {
  if (state.daily.chestClaimed) return;
  const q1 = (state.daily.guidedOrAudio || 0) >= 1;
  const q2 = (state.daily.cardsOrRight || 0) >= 5;
  const q3 = (state.daily.focusMins || 0) >= 5 || (state.daily.healedToday || 0) >= 1;
  if (!(q1 && q2 && q3)) {
    showToast('先完成今日 3 個輕鬆小任務，就可以打開寶箱啦！', 'primary');
    return;
  }
  state.daily.chestClaimed = true;
  playTone('win');
  launchConfetti();
  addXp(50, '開啟今日堅持寶箱！超有毅力！');
  render();
}

// =========================================================================
// 5. CLOUD SYNC (VERCEL SERVERLESS API -> SUPABASE FREE TIER)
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
  syncTimer = setTimeout(() => { pushCloudProfile(true); }, 1100);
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
      state = ensureDailyAndStreak({ ...defaultState(), ...(data.profile.state || {}) });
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
    if (activeModal === 'cloud') renderModal();
  }
}

async function connectCloudProfile(rawCode, rawName, rawPin, silent = false) {
  const code = String(rawCode || '').trim().toLowerCase().replace(/\s+/g, '-');
  if (!code) { showToast('請輸入學習代號（例如：ming 或 小明）', 'error'); return; }
  const displayName = String(rawName || code).trim() || code;
  const pin = String(rawPin || '').trim();

  const pullRes = await pullCloudProfile(code, pin, true);
  if (!pullRes.ok) {
    if (pullRes.data && pullRes.data.requiresPin && silent) openCloudModal();
    if (!silent) showToast((pullRes.data && pullRes.data.message) || '雲端登入失敗', 'error');
    return;
  }
  if (pullRes.found) {
    if (!silent) showToast(`☁️ 歡迎回來，${cloudCreds.displayName}！已同步雲端進度`, 'success');
  } else {
    saveCloudCreds({ code, displayName, pin });
    const pushed = await pushCloudProfile(true);
    if (pushed && !silent) showToast(`☁️ 已為「${displayName}」建立雲端學習檔案！`, 'success');
  }
  updateHud();
  if (activeModal === 'cloud') renderModal();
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

let heroFocusId = null;

function openCloudModal() { activeModal = 'cloud'; cloudModalTab = 'account'; renderModal(); }
function openToolsModal(tab = 'timer') { activeModal = 'tools'; toolsModalTab = tab; renderModal(); }
function openHeroGallery(heroId = null) { activeModal = 'heroes'; heroFocusId = heroId; renderModal(); }
function closeAllModals() { activeModal = null; renderModal(); }
function switchCloudModalTab(tab) { cloudModalTab = tab; if (tab === 'leaderboard') fetchLeaderboard(); else renderModal(); }
function switchToolsModalTab(tab) { toolsModalTab = tab; renderModal(); }

function getSpeakerHero(speaker) {
  if (typeof SPEAKER_HERO_MAP !== 'undefined' && SPEAKER_HERO_MAP[speaker]) {
    return SPEAKER_HERO_MAP[speaker];
  }
  return { img: '/assets/heroes/xiaoshi.webp', codename: '歷史英雄', heroId: 'xiaoshi', voice: 'general', voiceLabel: '⚔️ 熱血名將男聲' };
}

function speakHeroHook(heroId) {
  const h = (typeof HERO_ROSTER !== 'undefined') ? HERO_ROSTER.find(x => x.id === heroId) : null;
  if (!h) return;
  speakText(`我係${h.name}，${h.codename}！${h.memoryHook}`, {
    voice: h.voice || 'general',
    speaker: h.name
  });
}

function renderHeroGalleryModal() {
  const roster = (typeof HERO_ROSTER !== 'undefined') ? HERO_ROSTER : [];
  const ordered = heroFocusId
    ? [...roster.filter(h => h.id === heroFocusId), ...roster.filter(h => h.id !== heroFocusId)]
    : roster;
  return `
    <div class="modal-backdrop" onclick="if(event.target===this) closeAllModals()">
      <div class="modal-panel stack-md animate-pop" role="dialog" aria-modal="true" aria-label="中史超能英雄圖鑑">
        <div class="row-between">
          <div>
            <div class="text-xs font-extrabold text-sky">🦸 超級英雄 × 中國歷史・專屬英雄聲線圖鑑</div>
            <h2 class="text-lg font-extrabold" style="margin:2px 0 0;">10 位中史超能英雄檔案</h2>
          </div>
          <button onclick="closeAllModals()" class="btn btn-sm btn-subtle">✕ 關閉</button>
        </div>
        <p class="text-xs text-muted" style="margin:0;">每位英雄都有專屬中史聲調！點擊「🔊 聽英雄原聲」即時試聽不同男聲演繹要點！</p>
        <div class="hero-card-grid">
          ${ordered.map(h => `
            <article class="hero-card ${h.id === heroFocusId ? 'focused' : ''}">
              <div class="hero-card-top">
                <img src="${h.img}" alt="${escapeHtml(h.name)}" class="hero-card-img" />
                <div style="min-width:0; flex:1;">
                  <div class="text-base font-extrabold">${escapeHtml(h.name)}</div>
                  <span class="hero-code-pill">${escapeHtml(h.codename)}</span>
                  <div class="text-xs text-sky font-bold" style="margin-top:4px;">${escapeHtml(h.voiceLabel || '⚔️ 英雄男聲')}・⚡ ${escapeHtml(h.power)}</div>
                </div>
              </div>
              <div class="text-xs text-muted" style="line-height:1.55;">${escapeHtml(h.memoryHook)}</div>
              <div class="row-between" style="margin-top:auto;">
                <button onclick="speakHeroHook('${h.id}')" class="btn-speak">🔊 聽英雄原聲</button>
                <button onclick="closeAllModals(); openGuide(${h.stage}, 0);" class="btn btn-sm btn-primary">去第${h.stage}關 →</button>
              </div>
            </article>
          `).join('')}
        </div>
      </div>
    </div>
  `;
}

function renderStageLaunchModal() {
  const s = STAGES.find(x => x.id === selectedMapStageId) || STAGES[0];
  const stars = state.stageStars[s.id] || 0;
  const best = state.stageBest[s.id];
  const stepsDone = s.steps.filter((_, i) => state.guidedDone[`${s.id}_${i}`]).length;
  const wrongCnt = getActiveWrongIds().filter(id => {
    const q = findQuestionById(id);
    return q && q.stage === s.id;
  }).length;
  const heroIds = ['kongzi', 'jingke', 'qinshihuang', 'xiangyu', 'hanxin', 'laozi'];
  const hero = (typeof HERO_ROSTER !== 'undefined') ? HERO_ROSTER.find(h => h.id === heroIds[s.id - 1]) : null;

  return `
    <div class="modal-backdrop" onclick="if(event.target===this) closeAllModals()">
      <div class="modal-panel stack-md animate-pop" role="dialog" aria-modal="true" aria-label="${escapeHtml(s.code)} ${escapeHtml(s.title)}">
        <div class="row-between">
          <div class="row-wrap">
            <span class="tag btn-sky">${s.code}</span>
            <span class="text-xs font-bold text-muted">${s.era}・課本 ${s.pages}</span>
          </div>
          <button onclick="closeAllModals()" class="btn btn-sm btn-subtle">✕ 關閉</button>
        </div>

        <div style="display:flex; align-items:center; gap:14px;">
          ${hero ? `<img src="${hero.img}" alt="${escapeHtml(hero.name)}" class="hero-card-img" />` : ''}
          <div style="flex:1; min-width:0;">
            <h2 class="text-lg font-extrabold" style="margin:0;">${escapeHtml(s.title)}</h2>
            <div class="star-text font-bold ${stars > 0 ? 'text-warning' : 'text-muted'}" style="margin-top:4px;">${[1,2,3].map(n => n <= stars ? '★' : '☆').join('')}</div>
          </div>
        </div>

        <p class="text-sm text-muted" style="margin:0;">${escapeHtml(s.summary)}</p>

        <div class="subtle-box row-between text-xs" style="padding:11px 14px;">
          <span>🧭 引導：<strong>${stepsDone}/${s.steps.length}</strong> 步</span>
          <span>⚔️ 最高分：<strong>${best !== undefined ? best + '%' : '未測驗'}</strong></span>
          <span class="${wrongCnt > 0 ? 'text-error font-bold' : 'text-success font-bold'}">${wrongCnt > 0 ? `🏥 錯題 ${wrongCnt} 條` : '✓ 無待修錯題'}</span>
        </div>

        <div class="stack-sm">
          <button onclick="closeAllModals(); openGuide(${s.id}, ${stepsDone < s.steps.length ? stepsDone : 0});" class="btn btn-primary btn-lg btn-block">
            🎭 ${stepsDone < s.steps.length ? '開始引導學習（看英雄人物對話！）' : '重溫引導與英雄對話'}
          </button>
          <div class="grid-2">
            <button onclick="closeAllModals(); startStageQuiz(${s.id});" class="btn btn-sky btn-block">⚔️ 闖關測驗</button>
            <button onclick="closeAllModals(); openFlashcardsForStage(${s.id});" class="btn btn-subtle btn-block">🃏 語音閃卡</button>
          </div>
        </div>
      </div>
    </div>
  `;
}

function submitCloudForm(e) {
  e.preventDefault();
  const code = document.getElementById('cloud-code-input').value;
  const name = document.getElementById('cloud-name-input').value;
  const pin = document.getElementById('cloud-pin-input').value;
  if (!cloudStatus.enabled) {
    const cleanCode = String(code || '').trim().toLowerCase().replace(/\s+/g, '-');
    const cleanName = String(name || cleanCode).trim() || cleanCode;
    if (!cleanCode) { showToast('請輸入學習代號（例如：ming）', 'error'); return; }
    saveCloudCreds({ code: cleanCode, displayName: cleanName, pin: String(pin || '').trim() });
    updateHud();
    renderModal();
    showToast(`💾 已在本機記住「${cleanName}」！設定 Supabase 後即自動開啟跨裝置同步`, 'success');
    return;
  }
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
  const url = getShareUrl();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(url).then(() => showToast('已複製分享網址！', 'success'));
  } else {
    prompt('請複製以下分享網址：', url);
  }
}

function openOnboarding() {
  onboardingStep = 0;
  activeModal = 'onboarding';
  renderModal();
}

function setOnboardingStep(step) {
  stopSpeech(false);
  onboardingStep = Math.max(0, Math.min(2, step));
  playTone('good');
  renderModal();
}

function finishOnboarding(goToStage1 = false) {
  stopSpeech(false);
  state.onboarded = true;
  saveState();
  activeModal = null;
  renderModal();
  if (goToStage1) {
    playTone('win');
    showToast('🚀 出發！先聽聽英雄對話，輕鬆開始第 1 關！', 'success');
    openGuide(1, 0);
  } else {
    render();
    showToast('🗺️ 隨時點擊綠色按鈕或彩色關卡出發！', 'primary');
  }
}

function dismissCoachTip(key) {
  if (!state.tipsSeen) state.tipsSeen = {};
  state.tipsSeen[key] = true;
  saveState();
  render();
}

function toggleMoreHomeTools() {
  showMoreHomeTools = !showMoreHomeTools;
  render();
}

function renderOnboardingModal() {
  const dots = [0, 1, 2].map(i =>
    `<span class="onboard-dot ${i === onboardingStep ? 'active' : i < onboardingStep ? 'done' : ''}"></span>`
  ).join('');

  return `
    <div class="modal-backdrop">
      <div class="modal-panel onboard-panel stack-md animate-pop" role="dialog" aria-modal="true" aria-label="新手帶路・3步開始中史大冒險">
        <div class="row-between">
          <span class="tag btn-sky">🧭 新手帶路（第 ${onboardingStep + 1} / 3 步）</span>
          <button onclick="finishOnboarding(false)" class="btn btn-sm btn-subtle">跳過</button>
        </div>

        <div class="onboard-dots">${dots}</div>

        ${onboardingStep === 0 ? `
          <div class="stack-md text-center">
            <div class="onboard-hero-row">
              <img src="/assets/heroes/xiaoshi.webp" alt="小史" class="onboard-hero-img" />
              <img src="/assets/heroes/qinshihuang.webp" alt="秦始皇" class="onboard-hero-img" style="border-color: var(--gold);" />
            </div>
            <div class="stack-sm">
              <h2 class="text-xl font-extrabold" style="margin:0;">歡迎嚟到「中史大冒險」！</h2>
              <p class="text-sm text-muted" style="margin:0;">唔使死背 22 頁課本！我係<strong>小史</strong>，我會搵秦始皇、項羽、孔子用<strong>英雄男聲</strong>同你傾計，聽完故事就記實！</p>
            </div>

            <div class="subtle-box card-pad stack-sm" style="text-align:left;">
              <div class="text-xs font-extrabold text-primary">🔊 先開聲試聽秦始皇打招呼（可自選語言與語速）：</div>
              <button onclick="speakText('哈哈！朕係秦始皇！今日由我同各位英雄陪你極速溫中史，準備好闖關未？', { voice: 'emperor', speaker: '秦始皇' })" class="btn btn-sky btn-block">
                👑 按此試聽「秦始皇」英雄男聲
              </button>
              <div class="row-wrap" style="justify-content:center; padding-top:4px;">
                <button onclick="setSpeechLang('zh-HK')" class="btn btn-sm ${speechPrefs.lang === 'zh-HK' ? 'btn-primary' : 'btn-subtle'}">🇭🇰 廣東話</button>
                <button onclick="setSpeechLang('zh-TW')" class="btn btn-sm ${speechPrefs.lang !== 'zh-HK' ? 'btn-primary' : 'btn-subtle'}">🇹🇼 普通話</button>
                <button onclick="setSpeechRate(1.2)" class="btn btn-sm ${Math.abs(Number(speechPrefs.rate) - 1.2) < 0.06 ? 'btn-primary' : 'btn-subtle'}">🚶 1.2x</button>
                <button onclick="setSpeechRate(1.4)" class="btn btn-sm ${Math.abs(Number(speechPrefs.rate) - 1.4) < 0.06 ? 'btn-primary' : 'btn-subtle'}">🐇 1.4x</button>
                <button onclick="setSpeechRate(1.6)" class="btn btn-sm ${Math.abs(Number(speechPrefs.rate) - 1.6) < 0.06 ? 'btn-primary' : 'btn-subtle'}">⚡ 1.6x</button>
              </div>
            </div>

            <button onclick="setOnboardingStep(1)" class="btn btn-primary btn-lg btn-block">好正！睇下點樣玩 →</button>
          </div>
        ` : onboardingStep === 1 ? `
          <div class="stack-md">
            <div class="text-center stack-sm">
              <h2 class="text-xl font-extrabold" style="margin:0;">溫習好簡單，記住 3 步就夠！</h2>
              <p class="text-sm text-muted" style="margin:0;">每日只要 10 至 15 分鐘，跟住以下順序就一定記熟：</p>
            </div>

            <div class="stack-sm">
              <div class="onboard-step-item">
                <div class="onboard-step-num">🎭</div>
                <div>
                  <div class="text-base font-extrabold">第 1 步：睇英雄對話小劇場</div>
                  <div class="text-xs text-muted">聽英雄男聲講故事＋順口溜口訣，答 1 條簡單題就過關！</div>
                </div>
              </div>
              <div class="onboard-step-item">
                <div class="onboard-step-num">🃏</div>
                <div>
                  <div class="text-base font-extrabold">第 2 步：翻閃卡鎖實記憶</div>
                  <div class="text-xs text-muted">按一下閃卡即翻牌兼聽男聲答案，30 秒複習最關鍵考點！</div>
                </div>
              </div>
              <div class="onboard-step-item">
                <div class="onboard-step-num">⚔️</div>
                <div>
                  <div class="text-base font-extrabold">第 3 步：闖關儲星星（答錯唔怕！）</div>
                  <div class="text-xs text-muted">答錯嘅題會自動入「🏥 錯題室」，溫多兩次就變成必得分！</div>
                </div>
              </div>
            </div>

            <div class="grid-2">
              <button onclick="setOnboardingStep(0)" class="btn btn-subtle btn-block">← 上一步</button>
              <button onclick="setOnboardingStep(2)" class="btn btn-primary btn-block">明白晒！準備出發 →</button>
            </div>
          </div>
        ` : `
          <div class="stack-md text-center">
            <div class="onboard-hero-row">
              <img src="/assets/heroes/kongzi.webp" alt="孔子" class="onboard-hero-img" style="border-color: var(--sky);" />
            </div>
            <div class="stack-sm">
              <h2 class="text-xl font-extrabold" style="margin:0;">準備好開始第 1 關未？</h2>
              <p class="text-sm text-muted" style="margin:0;">我哋會先去<strong>「第一關・百家爭鳴」</strong>，見下孟嘗君同孔子點樣講解戰國人才大爆發！（其他進階工具已經幫你收起喺主頁下面，唔會阻住你！）</p>
            </div>

            <div class="stack-sm">
              <button onclick="finishOnboarding(true)" class="btn btn-primary btn-lg btn-block">🚀 立即開始第 1 關：百家爭鳴！</button>
              <button onclick="finishOnboarding(false)" class="btn btn-subtle btn-block">🗺️ 先睇精簡主頁地圖</button>
            </div>
          </div>
        `}
      </div>
    </div>
  `;
}

function renderModal() {
  const root = document.getElementById('modal-root');
  if (!activeModal) { root.innerHTML = ''; return; }

  if (activeModal === 'onboarding') {
    root.innerHTML = renderOnboardingModal();
    return;
  }

  if (activeModal === 'stage') {
    root.innerHTML = renderStageLaunchModal();
    return;
  }

  if (activeModal === 'heroes') {
    root.innerHTML = renderHeroGalleryModal();
    return;
  }

  if (activeModal === 'tools') {
    root.innerHTML = renderToolsModal();
    return;
  }

  const syncTimeStr = cloudStatus.lastSyncedAt
    ? new Date(cloudStatus.lastSyncedAt).toLocaleString('zh-HK', { hour12: false })
    : '尚未同步';

  root.innerHTML = `
    <div class="modal-backdrop" onclick="if(event.target===this) closeAllModals()">
      <div class="modal-panel stack-md animate-pop" role="dialog" aria-modal="true" aria-label="雲端進度同步與家長檢視">
        <div class="row-between">
          <div>
            <div class="text-xs font-bold text-primary">Supabase 免費雲端資料庫</div>
            <h2 class="text-lg font-extrabold" style="margin:2px 0 0;">☁️ 跨裝置同步與學習進度</h2>
          </div>
          <button onclick="closeAllModals()" class="btn btn-sm btn-subtle">✕ 關閉</button>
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
                <button onclick="pullCloudProfile('${escapeHtml(cloudCreds.code)}', '${escapeHtml(cloudCreds.pin || '')}', false)" ${!cloudStatus.enabled || cloudStatus.syncing ? 'disabled' : ''} class="btn btn-sm btn-subtle">從雲端重新載入</button>
                <button onclick="logoutCloudProfile()" class="btn btn-sm btn-error">切換其他學生</button>
              </div>
            </div>
          ` : ''}

          <form onsubmit="submitCloudForm(event)" class="subtle-box card-pad stack-sm">
            <div class="text-sm font-bold">${cloudCreds ? '切換或登入其他學習代號' : '登入或建立免費雲端學習代號'}</div>
            <p class="text-xs text-muted" style="margin:0;">只需記住一個「學習代號」，無論在手機、iPad 還是電腦打開同一個網址，輸入同一代號就能延續 XP、星數與錯題庫！</p>
            <div class="stack-sm">
              <div>
                <label class="text-xs font-bold" for="cloud-code-input">學習代號（必填，如 ming）</label>
                <input id="cloud-code-input" required placeholder="例如：ming" value="${cloudCreds ? escapeHtml(cloudCreds.code) : ''}" />
              </div>
              <div>
                <label class="text-xs font-bold" for="cloud-name-input">顯示名稱（選填，如 小明）</label>
                <input id="cloud-name-input" placeholder="例如：小明" value="${cloudCreds ? escapeHtml(cloudCreds.displayName) : ''}" />
              </div>
              <div>
                <label class="text-xs font-bold" for="cloud-pin-input">4 位數保護密碼（選填）</label>
                <input id="cloud-pin-input" type="password" inputmode="numeric" maxlength="8" placeholder="可留空" value="${cloudCreds ? escapeHtml(cloudCreds.pin || '') : ''}" />
              </div>
            </div>
            <button type="submit" class="btn btn-primary btn-block">${cloudStatus.enabled ? '☁️ 登入並同步雲端進度' : '💾 先儲存學生代號（本機模式）'}</button>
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
                  <thead><tr><th>#</th><th>學生</th><th>階級 / XP</th><th>星數</th><th>待修錯題</th></tr></thead>
                  <tbody>
                    ${leaderboardCache.map((p, idx) => {
                      const rk = getRankInfo(p.xp || 0).rank;
                      return `
                        <tr>
                          <td class="font-bold tabular">${idx + 1}</td>
                          <td><div class="font-bold">${escapeHtml(p.display_name || p.code)}</div><div class="text-xs text-muted">${escapeHtml(p.code)}</div></td>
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

function renderToolsModal() {
  const isDark = document.documentElement.classList.contains('dark');
  return `
    <div class="modal-backdrop" onclick="if(event.target===this) closeAllModals()">
      <div class="modal-panel stack-md animate-pop" role="dialog" aria-modal="true" aria-label="顯示設定與學習助手">
        <div class="row-between">
          <div>
            <div class="text-xs font-bold text-primary">學習助手與個人化設定</div>
            <h2 class="text-lg font-extrabold" style="margin:2px 0 0;">Aa 字體・⏱️ 計時・🗣️ 語音・🔔 提醒</h2>
          </div>
          <button onclick="closeAllModals()" class="btn btn-sm btn-subtle">✕ 關閉</button>
        </div>

        <div class="modal-tabs">
          <button onclick="switchToolsModalTab('speech')" class="btn btn-sm ${toolsModalTab === 'speech' ? 'btn-primary' : 'btn-subtle'}">🗣️ 語音男聲</button>
          <button onclick="switchToolsModalTab('display')" class="btn btn-sm ${toolsModalTab === 'display' ? 'btn-primary' : 'btn-subtle'}">Aa 字體與夜間</button>
          <button onclick="switchToolsModalTab('timer')" class="btn btn-sm ${toolsModalTab === 'timer' ? 'btn-primary' : 'btn-subtle'}">⏱️ 專注計時</button>
          <button onclick="switchToolsModalTab('reminder')" class="btn btn-sm ${toolsModalTab === 'reminder' ? 'btn-primary' : 'btn-subtle'}">🔔 每日提醒</button>
          <button onclick="switchToolsModalTab('companion')" class="btn btn-sm ${toolsModalTab === 'companion' ? 'btn-primary' : 'btn-subtle'}">🦉 小夥伴</button>
          <button onclick="openCloudModal()" class="btn btn-sm btn-subtle">☁️ 雲端同步</button>
          <button onclick="openOnboarding()" class="btn btn-sm btn-subtle">🧭 新手帶路</button>
        </div>

        ${toolsModalTab === 'display' ? `
          <div class="stack-md">
            <div class="subtle-box card-pad stack-sm">
              <div class="text-sm font-extrabold">🔠 選擇最舒服的字體大小</div>
              <div class="grid-btn-3">
                <button onclick="setFontSize('normal')" class="btn ${fontSize === 'normal' ? 'btn-primary' : 'btn-subtle'}" style="flex-direction:column; padding:12px 6px;">
                  <span style="font-size:14px;">標準</span>
                  <span class="text-xs" style="opacity:0.8;">適合大螢幕</span>
                </button>
                <button onclick="setFontSize('large')" class="btn ${fontSize === 'large' ? 'btn-primary' : 'btn-subtle'}" style="flex-direction:column; padding:12px 6px;">
                  <span style="font-size:17px;">大字（推薦）</span>
                  <span class="text-xs" style="opacity:0.85;">手機平板護眼</span>
                </button>
                <button onclick="setFontSize('xlarge')" class="btn ${fontSize === 'xlarge' ? 'btn-primary' : 'btn-subtle'}" style="flex-direction:column; padding:12px 6px;">
                  <span style="font-size:20px;">特大</span>
                  <span class="text-xs" style="opacity:0.8;">清晰易讀</span>
                </button>
              </div>
              <div class="card card-pad text-base" style="margin-top:4px;">
                <span class="text-xs font-bold text-primary">即時字體預覽：</span>
                <div>秦滅六國次序口訣：「喊趙薇去演戲」（韓、趙、魏、楚、燕、齊）。</div>
              </div>
            </div>

            <div class="subtle-box card-pad row-between">
              <div>
                <div class="text-sm font-extrabold">🎨 護眼主題模式</div>
                <div class="text-xs text-muted">目前：${isDark ? '🌙 沉靜夜間模式（適合晚間溫習）' : '☀️ 護眼暖紙日間模式（柔和不刺眼）'}</div>
              </div>
              <button onclick="toggleTheme()" class="btn btn-primary">${isDark ? '☀️ 轉日間暖紙' : '🌙 轉夜間模式'}</button>
            </div>
          </div>
        ` : toolsModalTab === 'timer' ? `
          <div class="stack-md">
            <div class="tint-primary card-pad stack-sm" style="border-radius:14px;">
              <div class="row-between">
                <span class="text-sm font-extrabold">今日專注時間：<span class="text-primary">${state.daily.focusMins || 0} 分鐘</span></span>
                <span class="text-xs text-muted">累積專注：${state.totalFocusMins || 0} 分鐘</span>
              </div>
              <p class="text-xs text-muted" style="margin:0;">開始計時後，可以自由切換去「引導學習」、「閃卡」或「測驗」，頂部會一直陪你倒數；完成即自動派發專注 XP 獎勵！</p>
            </div>
            <div class="grid-2">
              <button onclick="startFocusTimer(5)" class="btn btn-subtle" style="flex-direction:column; padding:14px;">
                <span class="text-base font-extrabold">⚡ 5 分鐘快溫</span>
                <span class="text-xs text-muted">快速重溫錯題・獎 +15 XP</span>
              </button>
              <button onclick="startFocusTimer(10)" class="btn btn-subtle" style="flex-direction:column; padding:14px;">
                <span class="text-base font-extrabold">🌱 10 分鐘微專注</span>
                <span class="text-xs text-muted">輕鬆起步零壓力・獎 +25 XP</span>
              </button>
              <button onclick="startFocusTimer(15)" class="btn btn-primary" style="flex-direction:column; padding:14px;">
                <span class="text-base font-extrabold">⭐ 15 分鐘黃金專注（推薦）</span>
                <span class="text-xs" style="opacity:0.9;">記憶黃金時段・獎 +35 XP</span>
              </button>
              <button onclick="startFocusTimer(25)" class="btn btn-subtle" style="flex-direction:column; padding:14px;">
                <span class="text-base font-extrabold">🍅 25 分鐘蕃茄鐘</span>
                <span class="text-xs text-muted">深度衝刺挑戰・獎 +60 XP</span>
              </button>
            </div>
            ${timerState.active ? `
              <div class="row-between subtle-box" style="padding:12px 14px;">
                <span class="text-sm font-bold">進行中：${formatClock(timerState.remainingSec)}</span>
                <div class="row-wrap">
                  <button onclick="toggleFocusTimer(); renderModal();" class="btn btn-sm btn-primary">${timerState.running ? '暫停' : '繼續'}</button>
                  <button onclick="stopFocusTimer(); renderModal();" class="btn btn-sm btn-error">結束計時</button>
                </div>
              </div>
            ` : ''}
          </div>
        ` : toolsModalTab === 'speech' ? `
          <div class="stack-md">
            <div class="subtle-box card-pad stack-sm">
              <div class="text-sm font-extrabold">朗讀語言（真人神經網絡英雄男聲）</div>
              <div class="grid-2">
                <button onclick="setSpeechLang('zh-HK')" class="btn ${speechPrefs.lang === 'zh-HK' ? 'btn-primary' : 'btn-subtle'}">🇭🇰 廣東話男聲（推薦）</button>
                <button onclick="setSpeechLang('zh-TW')" class="btn ${speechPrefs.lang !== 'zh-HK' ? 'btn-primary' : 'btn-subtle'}">🇹🇼 普通話多男聲</button>
              </div>
            </div>
            <div class="subtle-box card-pad stack-sm">
              <div class="text-sm font-extrabold">⚡ 朗讀語速（目前 ${speechPrefs.rate}x・支援極速溫習）</div>
              <div class="row-wrap">
                ${[
                  { r: 0.9, label: '🐢 0.9x 細聽' },
                  { r: 1.2, label: '🚶 1.2x 輕快' },
                  { r: 1.4, label: '🐇 1.4x 爽快' },
                  { r: 1.6, label: '⚡ 1.6x 極速' },
                  { r: 1.8, label: '🚀 1.8x 閃電' }
                ].map(sp => `
                  <button onclick="setSpeechRate(${sp.r})" class="btn btn-sm ${Math.abs(Number(speechPrefs.rate) - sp.r) < 0.06 ? 'btn-primary' : 'btn-subtle'}" style="flex:1; min-width:96px;">${sp.label}</button>
                `).join('')}
              </div>
            </div>
            <div class="subtle-box card-pad stack-sm">
              <div class="text-sm font-extrabold">🎭 中史英雄男聲聲線（點擊即切換＋試聽）</div>
              <p class="text-xs text-muted" style="margin:0;">小劇場會自動配對秦始皇、項羽、孔子、韓信等不同英雄男聲；這裡可自選日常朗讀重點／閃卡／題目嘅主角男聲：</p>
              <div class="grid-2">
                ${['narrator', 'emperor', 'warlord', 'sage', 'general', 'leader'].map(vk => {
                  const m = getVoiceMeta(vk);
                  const active = (speechPrefs.voice || 'narrator') === vk;
                  return `
                    <button onclick="setSpeechVoice('${vk}')" class="btn btn-sm ${active ? 'btn-primary' : 'btn-subtle'}" style="flex-direction:column; align-items:flex-start; padding:10px 12px; text-align:left;">
                      <span class="font-extrabold">${m.icon} ${m.label}</span>
                      <span class="text-xs" style="opacity:0.85;">${m.desc}</span>
                    </button>
                  `;
                }).join('')}
              </div>
            </div>
            <div class="subtle-box card-pad row-between">
              <div>
                <div class="text-sm font-bold">閃卡翻面自動朗讀答案</div>
                <div class="text-xs text-muted">開啟後，每次翻開閃卡都會自動用英雄男聲讀出標準答案</div>
              </div>
              <button onclick="toggleAutoRead()" class="btn btn-sm ${speechPrefs.autoRead ? 'btn-success' : 'btn-subtle'}">${speechPrefs.autoRead ? '✓ 已開啟' : '已關閉'}</button>
            </div>
            <div class="subtle-box card-pad row-between">
              <div>
                <div class="text-sm font-bold">答題慶祝音效</div>
                <div class="text-xs text-muted">答對、升級與計時完成時的提示音</div>
              </div>
              <button onclick="toggleSound()" class="btn btn-sm ${state.soundOn ? 'btn-success' : 'btn-subtle'}">${state.soundOn ? '🔊 開啟中' : '🔇 靜音'}</button>
            </div>
            <div class="row-wrap">
              <button onclick="speakText('秦滅六國次序口訣：喊趙薇去演戲，即係韓、趙、魏、楚、燕、齊！你一定記得實！', { voice: 'emperor', speaker: '秦始皇' })" class="btn btn-primary">👑 試聽秦始皇口訣</button>
              <button onclick="stopSpeech(true)" class="btn btn-subtle">⏹️ 停止朗讀</button>
            </div>
          </div>
        ` : toolsModalTab === 'reminder' ? `
          <div class="stack-md">
            <div class="tint-primary card-pad stack-sm" style="border-radius:14px;">
              <div class="text-sm font-extrabold">📅 方法一：一鍵加入手機／iPad 每日定時日曆提醒（最穩定！）</div>
              <p class="text-xs text-muted" style="margin:0;">選定每日溫習時間，下載後點開即可自動匯入 iPhone、iPad 或 Google 日曆，連續 30 天每日響鬧提醒返嚟溫 15 分鐘，日曆內更附帶一按即開的網站連結！</p>
              <div class="row-wrap" style="margin-top:6px;">
                <label class="text-xs font-bold" for="remind-time-input">每日提醒時間：</label>
                <input id="remind-time-input" type="time" value="${escapeHtml(state.reminderTime || '20:00')}" onchange="setReminderTime(this.value)" style="width:auto;" />
                <button onclick="downloadIcsReminder()" class="btn btn-primary">📥 下載日曆提醒檔 (.ics)</button>
              </div>
            </div>

            <div class="tint-success card-pad stack-sm" style="border-radius:14px;">
              <div class="text-sm font-extrabold">💬 方法二：家長正向鼓勵召喚短訊（WhatsApp 一鍵貼上）</div>
              <p class="text-xs text-muted" style="margin:0;">自動生成帶小朋友目前階級、連續天數、待修錯題與專屬學習連結的溫暖鼓勵訊息，用正向肯定代替催促！</p>
              <div><button onclick="copyParentReminderMsg()" class="btn btn-success">📋 複製正向鼓勵短訊</button></div>
            </div>

            <div class="subtle-box card-pad row-between">
              <div>
                <div class="text-sm font-bold">🔔 方法三：開啟瀏覽器桌面通知</div>
                <div class="text-xs text-muted">計時完成時彈出系統慶祝通知（支援電腦／Android Chrome）</div>
              </div>
              <button onclick="requestBrowserNotification()" class="btn btn-sm btn-subtle">開啟通知</button>
            </div>
          </div>
        ` : `
          <div class="stack-md">
            <p class="text-sm text-muted" style="margin:0;">選一個你最喜歡的學習小夥伴，陪伴你由「書童」一步步升級成為「中史狀元」！</p>
            <div class="grid-3">
              ${AVATARS.map(a => `
                <button onclick="selectAvatar('${a.id}')" class="avatar-option ${state.avatarId === a.id ? 'selected' : ''}">
                  <span style="font-size:32px;">${a.icon}</span>
                  <span class="text-sm font-extrabold">${a.name}</span>
                  <span class="text-xs text-muted text-center">${a.cheer}</span>
                </button>
              `).join('')}
            </div>
          </div>
        `}
      </div>
    </div>
  `;
}

// =========================================================================
// 6. CORE GAME LOGIC HELPERS
// =========================================================================

function getAvatar() {
  return AVATARS.find(a => a.id === state.avatarId) || AVATARS[0];
}

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function addXp(amount, label) {
  const prevRank = getRankInfo(state.xp).rank.name;
  state.xp += amount;
  const nextRank = getRankInfo(state.xp).rank.name;
  saveState();
  if (label) showToast(`+${amount} XP｜${label}`, 'primary');
  if (nextRank !== prevRank) {
    playTone('win');
    launchConfetti();
    showToast(`🎉 恭喜晉升「${nextRank}」！努力一定有回報！`, 'success');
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
  const q = findQuestionById(qid);
  if (q && q.stage) state.stageLastStudied[q.stage] = Date.now();

  if (!isCorrect) {
    const existing = state.wrongBank[qid] || { count: 0, streak: 0, mastered: false };
    state.wrongBank[qid] = {
      count: existing.count + 1,
      streak: 0,
      mastered: false,
      lastWrongAt: Date.now()
    };
  } else {
    state.daily.cardsOrRight = (state.daily.cardsOrRight || 0) + 1;
    if (state.wrongBank[qid] && !state.wrongBank[qid].mastered) {
      const entry = state.wrongBank[qid];
      entry.streak = (entry.streak || 0) + 1;
      if (entry.streak >= 2) {
        entry.mastered = true;
        state.daily.healedToday = (state.daily.healedToday || 0) + 1;
        launchConfetti();
        addXp(25, '錯題連續答對 2 次，完全克服！');
      }
    }
  }
  saveState();
}

function checkBadges() {
  const unlock = (id) => {
    if (!state.badges[id]) {
      state.badges[id] = true;
      const b = BADGES.find(x => x.id === id);
      if (b) showToast(`🏅 解鎖新徽章：${b.name}！`, 'success');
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
  }, 2900);
}

function updateHud() {
  const info = getRankInfo(state.xp);
  const av = getAvatar();
  const totalStars = STAGES.reduce((acc, s) => acc + (state.stageStars[s.id] || 0), 0);
  const wrongCount = getActiveWrongIds().length;

  const avatarEl = document.getElementById('hud-avatar-btn');
  if (avatarEl) {
    if (av.id === 'owl') {
      avatarEl.style.padding = '0';
      avatarEl.style.overflow = 'hidden';
      avatarEl.innerHTML = '<img src="/assets/heroes/xiaoshi.webp" alt="小史" class="mascot-thumb" />';
    } else {
      avatarEl.style.padding = '';
      avatarEl.style.overflow = '';
      avatarEl.textContent = av.icon;
    }
  }
  const rankEl = document.getElementById('hud-rank');
  if (rankEl) rankEl.textContent = `${info.rank.badge} ${info.rank.name}`;
  const xpEl = document.getElementById('hud-xp');
  if (xpEl) xpEl.textContent = `${state.xp} XP`;
  const streakEl = document.getElementById('hud-streak');
  if (streakEl) streakEl.textContent = `🔥 ${state.streakDays || 1}日`;
  const starsEl = document.getElementById('hud-stars');
  if (starsEl) starsEl.textContent = `★ ${totalStars}/${STAGES.length * 3}`;

  const wrongEl = document.getElementById('hud-wrong-count');
  if (wrongEl) {
    wrongEl.textContent = wrongCount;
    wrongEl.style.display = wrongCount > 0 ? 'inline-block' : 'none';
  }
  const mobileWrong = document.getElementById('mobile-wrong-badge');
  if (mobileWrong) {
    mobileWrong.textContent = wrongCount;
    mobileWrong.style.display = wrongCount > 0 ? 'inline-flex' : 'none';
  }

  const xpBar = document.getElementById('hud-xp-bar');
  if (xpBar) xpBar.style.width = `${info.pct}%`;
  const nextRankEl = document.getElementById('hud-next-rank');
  if (nextRankEl) {
    nextRankEl.textContent = info.next ? `距「${info.next.name}」尚欠 ${info.remaining} XP` : '已達最高階級！';
  }

  const cloudBtn = document.getElementById('btn-cloud-sync');
  if (cloudBtn) {
    if (cloudStatus.syncing) {
      cloudBtn.className = 'btn btn-sm btn-warning';
      cloudBtn.innerHTML = '☁️ <span class="hide-xs">同步中</span>';
    } else if (cloudStatus.enabled && cloudCreds && cloudCreds.code) {
      cloudBtn.className = 'btn btn-sm btn-success';
      cloudBtn.textContent = `☁️ ${cloudCreds.displayName}`;
    } else if (cloudStatus.enabled) {
      cloudBtn.className = 'btn btn-sm btn-subtle';
      cloudBtn.innerHTML = '☁️ <span class="hide-xs">同步</span>';
    } else {
      cloudBtn.className = 'btn btn-sm btn-subtle';
      cloudBtn.innerHTML = '💾 <span class="hide-xs">本機</span>';
    }
  }

  document.querySelectorAll('.nav-tab, .bottom-nav-item').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === currentTab);
  });
  updateTimerStrip();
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
  stopSpeech();
  currentTab = tab;
  if (tab === 'flashcards' && fcQueue.length === 0) rebuildFlashcardQueue();
  updateHud();
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// =========================================================================
// 7. VIEW RENDERERS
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

// -------------------- VIEW 1: CLEAN KID-FRIENDLY HOME & QUEST MAP --------------------
function renderMapView() {
  const av = getAvatar();
  const totalStars = STAGES.reduce((acc, s) => acc + (state.stageStars[s.id] || 0), 0);
  const masteredFc = FLASHCARDS.filter(f => state.flashStatus[f.id] === 'mastered').length;
  const wrongCount = getActiveWrongIds().length;
  const healedCount = getHealedWrongIds().length;
  const totalSteps = STAGES.reduce((acc, s) => acc + s.steps.length, 0);
  const doneSteps = Object.keys(state.guidedDone).length;
  const dueStages = getDueReviewStages();

  const quoteIdx = new Date().getDate() % DAILY_QUOTES.length;
  const dailyQuote = DAILY_QUOTES[quoteIdx];

  // Daily 3 quests status
  const q1Done = (state.daily.guidedOrAudio || 0) >= 1;
  const q2Done = (state.daily.cardsOrRight || 0) >= 5;
  const q3Done = (state.daily.focusMins || 0) >= 5 || (state.daily.healedToday || 0) >= 1;
  const questsDoneCnt = [q1Done, q2Done, q3Done].filter(Boolean).length;
  const allQuestsDone = questsDoneCnt === 3;

  // Smart single next step
  let recBadge = '今日只需做呢一步 👇';
  let recTitle = '第 1 關：百家爭鳴與稷下學宮';
  let recDesc = '先聽小史同歷史英雄傾計，輕鬆記熟戰國第一課！';
  let recBtnText = '🚀 立即開始第 1 關 →';
  let recAction = 'openGuide(1, 0)';

  if (wrongCount >= 3) {
    recBadge = `變強好機會・${wrongCount} 條錯題待修復`;
    recTitle = '去「錯題診療室」變強！';
    recDesc = '每克服 1 條錯題就等於真正考試多拿一分，連對 2 次即賺 +25 XP！';
    recBtnText = '🚑 立即修復錯題 →';
    recAction = 'startMistakeQuiz()';
  } else if (dueStages.length > 0) {
    const due = dueStages[0];
    recBadge = `⏰ 黃金重溫時機（已過 ${due.daysAgo} 天）`;
    recTitle = `重溫 ${due.stage.code}：${due.stage.title}`;
    recDesc = '花 2 分鐘翻幾張語音閃卡，即可把重點鎖進長期記憶！';
    recBtnText = '🃏 立即翻閃卡重溫 →';
    recAction = `openFlashcardsForStage(${due.stage.id})`;
  } else {
    const nextStage = STAGES.find(s => (state.stageStars[s.id] || 0) < 2);
    if (nextStage) {
      const sDone = nextStage.steps.filter((_, i) => state.guidedDone[`${nextStage.id}_${i}`]).length;
      if (sDone < nextStage.steps.length) {
        recTitle = `${nextStage.code}：${nextStage.title}`;
        recDesc = sDone === 0
          ? '先睇英雄男聲小劇場再答 1 條簡單題，完全唔使死背！'
          : `已完成 ${sDone}/${nextStage.steps.length} 步，繼續聽下一個英雄故事就可以闖關啦！`;
        recBtnText = sDone === 0 ? `🚀 開始 ${nextStage.code} 學習 →` : `🚀 繼續 ${nextStage.code}（第 ${sDone + 1} 步）→`;
        recAction = `openGuide(${nextStage.id}, ${sDone})`;
      } else {
        recBadge = '準備好儲星星啦 ⭐';
        recTitle = `挑戰 ${nextStage.code} 闖關測驗！`;
        recDesc = '你已經睇完呢關要點，試下衝刺 3 粒星拿高分獎勵！';
        recBtnText = `⚔️ 開始 ${nextStage.code} 測驗 →`;
        recAction = `startStageQuiz(${nextStage.id})`;
      }
    } else {
      recBadge = '👑 六關全通！終極挑戰';
      recTitle = '15 題「中史狀元」Boss 戰';
      recDesc = '你已經精通六大關卡，快啲衝擊狀元稱號！';
      recBtnText = '👑 挑戰狀元 Boss 戰 →';
      recAction = 'startBossQuiz()';
    }
  }

  const nextRecId = (STAGES.find(s => (state.stageStars[s.id] || 0) < 2) || STAGES[0]).id;
  const units = [
    { title: '第一單元：春秋戰國', sub: '百家爭鳴・風雲人物與成語', bannerCls: 'duo-unit-green', stoneCls: 'duo-stone-green', ids: [1, 2], icons: ['📜', '⚔️'] },
    { title: '第二單元：大秦帝國與楚漢', sub: '統一六國・中央集權・楚漢相爭', bannerCls: 'duo-unit-blue', stoneCls: 'duo-stone-blue', ids: [3, 4], icons: ['🏯', '🔥'] },
    { title: '第三單元：兩漢盛世與興衰', sub: '漢武文治武功・東漢戚宦與黃巾', bannerCls: 'duo-unit-gold', stoneCls: 'duo-stone-gold', ids: [5, 6], icons: ['🐎', '👑'] }
  ];
  const shortNames = ['百家爭鳴', '風雲人物', '大秦統一', '楚漢相爭', '漢武盛世', '東漢衰亡'];

  return `
    <div class="stack-lg animate-pop">
      <!-- 1. Focused Single Next-Step Hero Card (Zero Clutter) -->
      <section class="card home-start-card card-pad stack-md">
        <div style="display:flex; align-items:center; gap:14px;">
          <button onclick="openToolsModal('companion')" class="subtle-box" style="font-size:34px; width:64px; height:64px; padding:0; overflow:hidden; display:flex; align-items:center; justify-content:center; flex-shrink:0; border-radius:18px;" title="更換打氣小夥伴">
            ${av.id === 'owl' ? '<img src="/assets/heroes/xiaoshi.webp" alt="小史" class="mascot-thumb" />' : av.icon}
          </button>
          <div style="flex:1; min-width:0;">
            <div class="text-xs font-extrabold text-primary">${recBadge}</div>
            <h2 class="text-lg font-extrabold" style="margin:2px 0 0;">${recTitle}</h2>
            <p class="text-sm text-muted" style="margin:3px 0 0;">${recDesc}</p>
          </div>
        </div>

        <button onclick="${recAction}" class="btn btn-primary btn-lg btn-block">${recBtnText}</button>

        <div class="row-between">
          <div class="home-progress-pill">
            <span>🧭 進度 ${doneSteps}/${totalSteps} 步</span>
            <span>•</span>
            <span>🎁 今日任務 ${questsDoneCnt}/3</span>
            ${wrongCount > 0 ? `<span>•</span><span class="text-error">🏥 錯題 ${wrongCount}</span>` : ''}
          </div>
          <button onclick="openOnboarding()" class="btn btn-sm btn-subtle" style="padding:5px 10px;">🧭 點樣玩？</button>
        </div>
      </section>

      ${allQuestsDone && !state.daily.chestClaimed ? `
        <section class="tint-warning card-pad row-between animate-pop" style="border-radius:18px;">
          <div class="text-sm font-extrabold">🎉 太棒啦！今日 3 個小任務全部完成！</div>
          <button onclick="claimDailyChest()" class="btn btn-primary btn-sm">🎁 領取寶箱 +50 XP</button>
        </section>
      ` : ''}

      <!-- 2. Clean Duolingo 6-Stage Quest Trail (Tap Any Stone to Launch) -->
      <section class="card card-pad stack-md">
        <div>
          <h2 class="text-base font-extrabold" style="margin:0;">🗺️ 六大中史闖關地圖</h2>
          <div class="text-xs text-muted">直接點選任何一粒彩色關卡石階，即可揀「英雄對話」、「閃卡」或「測驗」！</div>
        </div>

        <div class="stack-md">
          ${units.map(u => `
            <div class="stack-sm">
              <div class="duo-unit-banner ${u.bannerCls}">
                <div>
                  <div class="text-xs font-extrabold" style="opacity:0.92;">${u.sub}</div>
                  <div class="text-base font-extrabold">${u.title}</div>
                </div>
                <span class="text-xs font-extrabold" style="background:rgba(255,255,255,0.22); padding:4px 10px; border-radius:999px;">
                  ${u.ids.map(id => STAGES.find(x => x.id === id).pages).join(' / ')}
                </span>
              </div>
              <div class="duo-path-lane">
                ${u.ids.map((sid, localIdx) => {
                  const s = STAGES.find(x => x.id === sid);
                  const stars = state.stageStars[s.id] || 0;
                  const isCur = s.id === nextRecId;
                  const isDue = dueStages.some(d => d.stage.id === s.id);
                  const stoneTone = stars >= 2 ? 'duo-stone-done' : u.stoneCls;
                  const offsetCls = localIdx % 2 === 0 ? 'offset-left' : 'offset-right';
                  return `
                    <div class="duo-step-wrap ${offsetCls}" style="${isCur ? 'margin-top:26px;' : ''}">
                      ${isCur ? '<div class="duo-start-bubble">開始挑戰！</div>' : ''}
                      <button onclick="selectMapStage(${s.id})" class="duo-stone-btn ${stoneTone}" aria-label="${s.code} ${s.title}">
                        <span>${stars >= 2 ? '★' : u.icons[localIdx]}</span>
                        ${isDue ? '<span class="quest-due-dot">重溫</span>' : ''}
                      </button>
                      <div class="text-center">
                        <div class="text-xs font-extrabold">${s.code}・${shortNames[s.id - 1]}</div>
                        <div class="star-text ${stars > 0 ? 'text-warning' : 'text-muted'}" style="font-size:13px;">${[1,2,3].map(n => n <= stars ? '★' : '☆').join('')}</div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <!-- 3. Collapsible Secondary Tools Drawer (Tucked Away By Default!) -->
      <section class="stack-md">
        <button onclick="toggleMoreHomeTools()" class="more-drawer-toggle" aria-expanded="${showMoreHomeTools ? 'true' : 'false'}">
          <span>🧰 ${showMoreHomeTools ? '收起進階工具與溫習計劃' : '展開更多工具（英雄圖鑑・小遊戲・每日任務・7日計劃・徽章）'}</span>
          <span>${showMoreHomeTools ? '▴' : '▾'}</span>
        </button>

        ${showMoreHomeTools ? `
          <div class="stack-lg animate-pop">
            <!-- Quick Advanced Shortcuts -->
            <section class="card card-pad stack-sm">
              <div class="text-sm font-extrabold">✨ 更多好玩與進階功能</div>
              <div class="grid-2">
                <button onclick="openHeroGallery()" class="btn btn-sky btn-block">🦸 10 位英雄圖鑑與原聲</button>
                <button onclick="switchTab('games')" class="btn btn-primary btn-block">🧩 配對與時序小遊戲</button>
                <button onclick="startBossQuiz()" class="btn btn-warning btn-block">👑 15 題狀元 Boss 戰</button>
                <button onclick="openToolsModal('reminder')" class="btn btn-subtle btn-block">🔔 設定每日溫習提醒</button>
              </div>
              <div class="tint-warning row-between" style="padding:10px 14px; border-radius:12px; margin-top:4px;">
                <span class="text-xs font-bold">🌱 今日打氣：${dailyQuote}</span>
                <button onclick="speakDailyQuote()" class="btn-speak">🔊 聽打氣</button>
              </div>
            </section>

            <!-- Daily 3 Mini Quests -->
            <section class="card card-pad stack-sm">
              <div class="row-between">
                <div>
                  <h3 class="text-base font-extrabold" style="margin:0;">🎁 今日 3 個輕鬆小任務（＋50 XP）</h3>
                  <div class="text-xs text-muted">每日達成 3 個微目標就已經超棒！</div>
                </div>
                ${state.daily.chestClaimed ? `
                  <span class="tag tint-success text-success">✓ 今日已領取</span>
                ` : `
                  <button onclick="claimDailyChest()" class="btn btn-sm ${allQuestsDone ? 'btn-primary' : 'btn-subtle'}">
                    ${allQuestsDone ? '🎉 領取寶箱 +50 XP' : '🎁 查看開箱條件'}
                  </button>
                `}
              </div>
              <div class="grid-3">
                <div class="${q1Done ? 'tint-success' : 'subtle-box'}" style="padding:12px 14px; border-radius:13px;">
                  <div class="text-xs font-extrabold ${q1Done ? 'text-success' : 'text-primary'}">${q1Done ? '✅ 已完成' : '1️⃣ 聽讀暖身'}</div>
                  <div class="text-sm font-bold" style="margin-top:3px;">讀 1 步引導或聽 1 次朗讀</div>
                  <div class="text-xs text-muted">進度：${Math.min(1, state.daily.guidedOrAudio || 0)} / 1</div>
                </div>
                <div class="${q2Done ? 'tint-success' : 'subtle-box'}" style="padding:12px 14px; border-radius:13px;">
                  <div class="text-xs font-extrabold ${q2Done ? 'text-success' : 'text-primary'}">${q2Done ? '✅ 已完成' : '2️⃣ 記憶鞏固'}</div>
                  <div class="text-sm font-bold" style="margin-top:3px;">溫 5 張閃卡或答對 5 題</div>
                  <div class="text-xs text-muted">進度：${Math.min(5, state.daily.cardsOrRight || 0)} / 5</div>
                </div>
                <div class="${q3Done ? 'tint-success' : 'subtle-box'}" style="padding:12px 14px; border-radius:13px;">
                  <div class="text-xs font-extrabold ${q3Done ? 'text-success' : 'text-primary'}">${q3Done ? '✅ 已完成' : '3️⃣ 專注或修錯'}</div>
                  <div class="text-sm font-bold" style="margin-top:3px;">專注 5 分鐘或修 1 條錯題</div>
                  <div class="text-xs text-muted">專注 ${state.daily.focusMins || 0} 分・修錯 ${state.daily.healedToday || 0} 條</div>
                </div>
              </div>
            </section>

            <!-- 4 Key Progress Metrics -->
            <section class="grid-4">
              <div class="card card-pad">
                <div class="text-xs text-muted">引導學習</div>
                <div class="text-xl font-extrabold tabular" style="margin-top:4px;">${doneSteps} <span class="text-xs text-muted">/ ${totalSteps} 步</span></div>
              </div>
              <div class="card card-pad">
                <div class="text-xs text-muted">關卡星數</div>
                <div class="text-xl font-extrabold tabular text-warning" style="margin-top:4px;">★ ${totalStars} <span class="text-xs text-muted">/ ${STAGES.length * 3}</span></div>
              </div>
              <div class="card card-pad">
                <div class="text-xs text-muted">閃卡記熟</div>
                <div class="text-xl font-extrabold tabular text-success" style="margin-top:4px;">${masteredFc} <span class="text-xs text-muted">/ ${FLASHCARDS.length}</span></div>
              </div>
              <div class="card card-pad" style="cursor:pointer;" onclick="switchTab('mistakes')">
                <div class="text-xs text-muted">錯題待修 / 已修</div>
                <div class="text-xl font-extrabold tabular" style="margin-top:4px;"><span class="text-error">${wrongCount}</span> <span class="text-xs text-muted">/ ${healedCount}</span></div>
              </div>
            </section>

            <!-- 7-Day Study Plan -->
            <section class="card card-pad stack-md">
              <div class="row-between">
                <div>
                  <h3 class="text-base font-extrabold" style="margin:0;">📅 七日反覆溫習計劃表（每日 15 分鐘）</h3>
                  <div class="text-xs text-muted">完成每日目標打勾打卡，賺取 +20 XP！</div>
                </div>
                <span class="text-xs font-bold text-primary tabular">已完成 ${Object.values(state.checkedDays).filter(Boolean).length} / 7 日</span>
              </div>
              <div class="stack-sm">
                ${STUDY_PLAN_7DAYS.map(d => {
                  const checked = !!state.checkedDays[d.day];
                  return `
                    <div class="${checked ? 'tint-success' : 'subtle-box'}" style="padding:13px 15px; border-radius:14px; display:flex; align-items:flex-start; gap:12px;">
                      <button onclick="toggleStudyDay(${d.day})" class="check-box ${checked ? 'checked' : ''}" aria-label="標記第${d.day}日完成">${checked ? '✓' : ''}</button>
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

            <!-- Achievements -->
            <section class="card card-pad stack-md">
              <div class="row-between">
                <h3 class="text-base font-extrabold" style="margin:0;">🏅 學習成就徽章（${Object.keys(state.badges).length} / ${BADGES.length}）</h3>
                <button onclick="confirmResetProgress()" class="btn btn-sm btn-subtle text-muted">重設本機進度</button>
              </div>
              <div class="grid-4">
                ${BADGES.map(b => {
                  const got = !!state.badges[b.id];
                  return `
                    <div class="${got ? 'tint-primary' : 'subtle-box'}" style="padding:14px; border-radius:14px; ${got ? '' : 'opacity:0.62;'}">
                      <div class="text-xl">${b.icon}</div>
                      <div class="text-sm font-extrabold" style="margin-top:4px;">${b.name}</div>
                      <div class="text-xs text-muted" style="margin-top:2px;">${b.desc}</div>
                    </div>
                  `;
                }).join('')}
              </div>
            </section>
          </div>
        ` : ''}
      </section>
    </div>
  `;
}

function selectMapStage(id) {
  selectedMapStageId = id;
  activeModal = 'stage';
  playTone('good');
  render();
  renderModal();
}

function toggleStudyDay(day) {
  const wasChecked = !!state.checkedDays[day];
  state.checkedDays[day] = !wasChecked;
  if (!wasChecked) {
    playTone('good');
    launchConfetti();
    addXp(20, `完成 Day ${day} 溫習打卡，好有毅力！`);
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

// -------------------- VIEW 2: GUIDED LEARNING WITH VOICE READ-ALOUD --------------------
function openGuide(stageId, stepIdx = 0) {
  stopSpeech();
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
      ${!state.tipsSeen?.guide ? `
        <div class="coach-tip-bar animate-pop">
          <div class="text-xs font-bold">💡 <strong>小史帶路：</strong>先按「<strong>🎬 多聲線播整場劇</strong>」聽英雄傾計，拉落去答完最底條小問題就完成呢一步啦！</div>
          <button onclick="dismissCoachTip('guide')" class="btn btn-sm btn-primary" style="flex-shrink:0;">知道啦 ✓</button>
        </div>
      ` : ''}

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
          <div class="row-wrap">
            <button onclick="speakGuidePoint(${stage.id}, ${guideStepIdx}, 'all')" class="btn-speak">🔊 朗讀重點</button>
            <button onclick="toggleMaskKeywords()" class="btn btn-sm ${maskKeywords ? 'btn-primary' : 'btn-subtle'}">
              ${maskKeywords ? '👁️ 自測中' : '🙈 遮字自測'}
            </button>
          </div>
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
          <h3 class="text-lg font-extrabold" style="margin:0;">${step.title}</h3>
          ${isStepDone ? '<span class="tag tint-success text-success">✓ 已完成本步</span>' : ''}
        </div>

        ${(() => {
          const dlg = getDialogue(stepKey);
          if (!dlg) return '';
          const visibleCnt = getDialogueCount(stepKey);
          const totalLines = dlg.lines.length;
          const allShown = visibleCnt >= totalLines;
          const userAvatar = getAvatar().icon;
          const isThisPlaying = dialogueDramaState.playing && dialogueDramaState.stepKey === stepKey;
          return `
            <div class="dialogue-theater stack-md">
              <div class="row-between">
                <div>
                  <div class="row-wrap">
                    <span class="tag btn-sky">🎭 歷史人物對話小劇場</span>
                    <span class="text-xs font-bold text-muted">📍 ${escapeHtml(dlg.scene)}</span>
                  </div>
                  <div class="text-base font-extrabold" style="margin-top:4px;">${escapeHtml(dlg.title)}</div>
                </div>
                <div class="row-wrap">
                  ${isThisPlaying
                    ? `<button onclick="stopSpeech(true)" class="btn btn-sm btn-error">⏹️ 停止播劇</button>`
                    : `<button onclick="playDialogueDrama('${stepKey}')" class="btn btn-sm btn-sky">🎬 多聲線播整場劇</button>`
                  }
                  <button onclick="cycleSpeechRate()" class="btn btn-sm btn-subtle" title="一鍵切換語速（0.9x 至 1.8x）">⚡ ${speechPrefs.rate}x</button>
                  <button onclick="openHeroGallery()" class="btn btn-sm btn-subtle">🦸 英雄圖鑑</button>
                  ${!allShown ? `<button onclick="expandAllDialogue('${stepKey}')" class="btn btn-sm btn-subtle">展開全部 (${totalLines}句)</button>` : ''}
                </div>
              </div>

              <div class="chat-stream">
                ${dlg.lines.slice(0, visibleCnt).map((ln, li) => {
                  const speakingNow = dialogueDramaState.stepKey === stepKey && dialogueDramaState.lineIdx === li;
                  const hero = getSpeakerHero(ln.speaker);
                  return `
                    <div class="chat-row ${ln.side} animate-pop">
                      <div class="chat-avatar-col">
                        <button onclick="openHeroGallery('${hero.heroId}')" class="chat-avatar" title="點擊查看 ${escapeHtml(ln.speaker)} 英雄記憶卡">
                          <img src="${hero.img}" alt="${escapeHtml(ln.speaker)}" class="chat-avatar-img" />
                        </button>
                      </div>
                      <div class="chat-bubble-wrap">
                        <div class="chat-speaker-meta">
                          <strong class="${ln.side === 'right' ? 'text-primary' : 'text-sky'}">${escapeHtml(ln.speaker)}</strong>
                          <span class="hero-code-pill">⚡ ${escapeHtml(hero.codename)}</span>
                          <span class="text-xs font-bold text-muted">${escapeHtml(hero.voiceLabel || '')}</span>
                        </div>
                        <div class="chat-bubble ${speakingNow ? 'speaking-now' : ''}">
                          <div style="flex:1; min-width:0;">${formatClozeText(ln.text)}</div>
                          <button onclick="speakDialogueLine('${stepKey}', ${li})" class="btn-speak" title="以 ${escapeHtml(ln.speaker)} 專屬聲線朗讀">🔊</button>
                        </div>
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              ${!allShown ? `
                <div class="row-between" style="padding-top:2px;">
                  <span class="text-xs text-muted">已閱讀 ${visibleCnt} / ${totalLines} 句（看完即獲 +10 XP！）</span>
                  <button onclick="nextDialogueLine('${stepKey}')" class="btn btn-primary">
                    👆 下一句對話 (${visibleCnt}/${totalLines}) →
                  </button>
                </div>
              ` : `
                <div class="row-between text-xs text-success font-extrabold">
                  <span>✨ 你已經睇完這場小劇場！下面有重點筆記與口訣幫你再加深記憶 👇</span>
                </div>
              `}
            </div>
          `;
        })()}

        <div class="tint-warning row-between" style="padding:14px 16px; border-radius:14px;">
          <div style="flex:1; min-width:200px;">
            <div class="text-xs font-extrabold text-warning">💡 記憶口訣與速記秘笈（聽多兩次更易入腦！）</div>
            <div class="text-base font-bold" style="margin-top:4px;">${escapeHtml(step.mnemonic)}</div>
          </div>
          <button onclick="speakGuidePoint(${stage.id}, ${guideStepIdx}, 'mnemonic')" class="btn-speak">🔊 聽口訣</button>
        </div>

        <ul class="bullet-list stack-sm">
          ${step.points.map((pt, pi) => `
            <li class="bullet-item">
              <div class="bullet-left">
                <span class="bullet-dot"></span>
                <span>${formatClozeText(pt)}</span>
              </div>
              <button onclick="speakGuidePoint(${stage.id}, ${guideStepIdx}, ${pi})" class="btn-speak" title="朗讀這一點">🔊</button>
            </li>
          `).join('')}
        </ul>

        ${step.table ? `
          <div class="table-wrap">
            <table class="study-table">
              <thead><tr>${step.table.headers.map(h => `<th>${escapeHtml(h)}</th>`).join('')}</tr></thead>
              <tbody>
                ${step.table.rows.map(row => `
                  <tr>${row.map((cell, ci) => `<td class="${ci === 0 ? 'font-bold' : ''}">${escapeHtml(cell)}</td>`).join('')}</tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : ''}

        <div class="tint-error row-between" style="padding:13px 15px; border-radius:14px;">
          <div class="text-sm" style="flex:1;"><strong class="text-error">⚠️ 考試重點提醒：</strong>${escapeHtml(step.trap)}</div>
          <button onclick="speakGuidePoint(${stage.id}, ${guideStepIdx}, 'trap')" class="btn-speak">🔊</button>
        </div>

        <hr class="divider" />

        <div class="stack-sm">
          <div class="row-between">
            <span class="text-sm font-extrabold text-primary">⚡ 即時小檢查（答對完成本步 ＋15 XP）</span>
            <button onclick="speakGuidePoint(${stage.id}, ${guideStepIdx}, 'check')" class="btn-speak">🔊 讀題目</button>
          </div>
          <div class="text-base font-bold">${escapeHtml(step.check.q)}</div>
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
            <div class="${answeredIdx === step.check.answer ? 'tint-success' : 'tint-warning'} row-between" style="padding:13px 15px; border-radius:13px;">
              <div class="text-sm" style="flex:1;">
                <div class="font-extrabold">${answeredIdx === step.check.answer ? '✅ ' + randomFrom(PRAISE_CORRECT) : '💡 ' + randomFrom(PRAISE_GROWTH_WRONG)}</div>
                <div style="margin-top:4px;">${escapeHtml(step.check.explain)}</div>
              </div>
              <button onclick="speakGuidePoint(${stage.id}, ${guideStepIdx}, 'explain')" class="btn-speak">🔊 聽解析</button>
            </div>
          ` : ''}
        </div>

        <div class="row-between" style="padding-top:6px;">
          <button onclick="selectGuideStep(${guideStepIdx - 1})" ${guideStepIdx === 0 ? 'disabled' : ''} class="btn btn-subtle">← 上一步</button>
          <div class="row-wrap">
            ${!isStepDone ? `<button onclick="markGuideStepDone('${stepKey}')" class="btn btn-subtle">✓ 標記已讀熟</button>` : ''}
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
  stopSpeech();
  const stage = STAGES.find(s => s.id === guideStageId);
  if (idx < 0 || idx >= stage.steps.length) return;
  guideStepIdx = idx;
  render();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function toggleMaskKeywords() {
  maskKeywords = !maskKeywords;
  playTone('good');
  showToast(maskKeywords ? '🙈 已隱藏關鍵詞！點擊藍色虛線方塊即可揭曉自測' : '👁️ 已顯示全部關鍵詞', 'primary');
  render();
}

function markGuideStepDone(stepKey) {
  const [sid] = stepKey.split('_').map(Number);
  state.stageLastStudied[sid] = Date.now();
  state.daily.guidedOrAudio = (state.daily.guidedOrAudio || 0) + 1;
  if (!state.guidedDone[stepKey]) {
    state.guidedDone[stepKey] = true;
    playTone('good');
    addXp(10, '認真讀完一步，做得好！');
  } else {
    saveState();
  }
  render();
}

function answerGuideCheck(stepKey, chosen) {
  const [sid, sidx] = stepKey.split('_').map(Number);
  const step = STAGES.find(s => s.id === sid).steps[sidx];
  guideCheckAnswered[stepKey] = chosen;
  const correct = chosen === step.check.answer;
  state.stageLastStudied[sid] = Date.now();
  state.daily.guidedOrAudio = (state.daily.guidedOrAudio || 0) + 1;
  recordAnswerResult('g_' + stepKey, correct);
  if (correct) {
    playTone('good');
    if (!state.guidedDone[stepKey]) {
      state.guidedDone[stepKey] = true;
      addXp(15, '小檢查一擊即中！');
    } else {
      saveState();
    }
  } else {
    playTone('bad');
    showToast('好發現！已自動收進錯題診療室，聽完解析再練一次就會記實！', 'primary');
  }
  render();
}

// -------------------- VIEW 3: FLASHCARDS WITH VOICE READ-ALOUD --------------------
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
      ${!state.tipsSeen?.flashcards ? `
        <div class="coach-tip-bar animate-pop">
          <div class="text-xs font-bold">💡 <strong>閃卡秘笈：</strong>點一下張卡就會翻去背面睇答案！記熟咗就按綠色「✅ 記熟咗」賺 XP！</div>
          <button onclick="dismissCoachTip('flashcards')" class="btn btn-sm btn-primary" style="flex-shrink:0;">明白 ✓</button>
        </div>
      ` : ''}
      <section class="card card-pad stack-sm">
        <div class="row-between">
          <div>
            <h2 class="text-base font-extrabold" style="margin:0;">🃏 間隔重複語音閃卡</h2>
            <div class="text-xs text-muted">可點擊「🔊 朗讀」邊聽邊背；按「還未記熟」會自動安排 2 張後再考你一次！</div>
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
          <div style="font-size:44px;">🎉</div>
          <h3 class="text-lg font-extrabold" style="margin:0;">太厲害了！這組閃卡你已全部記熟！</h3>
          <p class="text-sm text-muted" style="margin:0;">你可以切換其他關卡，或重新抽卡反覆鞏固長期記憶。</p>
          <div><button onclick="fcOnlyUnmastered=false; rebuildFlashcardQueue(); render();" class="btn btn-primary">重新抽卡反覆溫習</button></div>
        </section>
      ` : `
        <section class="stack-sm">
          <div class="row-between text-xs text-muted" style="padding:0 4px;">
            <span>第 ${fcIdx + 1} / ${fcQueue.length} 張</span>
            <div class="row-wrap">
              <button onclick="speakFlashcard(fcFlipped ? 'back' : 'front')" class="btn-speak">🔊 朗讀本面</button>
              <button onclick="openToolsModal('speech')" class="btn btn-sm btn-subtle">⚙️ 語音設定</button>
            </div>
          </div>

          <div class="flashcard-scene">
            <div onclick="flipCard()" class="flashcard-inner ${fcFlipped ? 'is-flipped' : ''}">
              <div class="flashcard-face card">
                <div class="row-between">
                  <span class="tag tint-primary text-primary">第${card.stage}關・${card.tag}</span>
                  <span class="text-xs text-muted">點擊翻面看答案 ↻</span>
                </div>
                <div class="text-center" style="padding:26px 8px;">
                  <div class="text-xl font-extrabold">${escapeHtml(card.front)}</div>
                  <div class="text-sm text-muted" style="margin-top:12px;">💡 提示：${escapeHtml(card.hint)}</div>
                </div>
                <div class="text-center text-xs font-bold text-primary">先在心裡說一次，再點卡片核對（大聲讀出記得更快！）</div>
              </div>

              <div class="flashcard-face flashcard-back card tint-primary">
                <div class="row-between">
                  <span class="tag btn-primary">標準要點答案</span>
                  <span class="text-xs text-muted">點擊翻回題面 ↻</span>
                </div>
                <div class="text-base pre-line font-bold" style="padding:18px 4px;">${escapeHtml(card.back)}</div>
                <div class="text-sm text-muted">💡 ${escapeHtml(card.hint)}</div>
              </div>
            </div>
          </div>

          <div class="grid-btn-3">
            <button onclick="rateFlashcard('again')" class="btn btn-error" style="flex-direction:column; padding:13px 8px;">
              <span>😅 還未記熟</span><span class="text-xs text-muted">2 張後重考</span>
            </button>
            <button onclick="rateFlashcard('learning')" class="btn btn-warning" style="flex-direction:column; padding:13px 8px;">
              <span>🤔 有點印象</span><span class="text-xs text-muted">+5 XP</span>
            </button>
            <button onclick="rateFlashcard('mastered')" class="btn btn-success" style="flex-direction:column; padding:13px 8px;">
              <span>✅ 完全記住</span><span class="text-xs text-muted">+12 XP</span>
            </button>
          </div>
        </section>
      `}
    </div>
  `;
}

function setFcFilter(val) { stopSpeech(); fcStageFilter = val; rebuildFlashcardQueue(); render(); }
function toggleFcUnmastered() { stopSpeech(); fcOnlyUnmastered = !fcOnlyUnmastered; rebuildFlashcardQueue(); render(); }

function flipCard() {
  fcFlipped = !fcFlipped;
  render();
  if (fcFlipped && speechPrefs.autoRead) {
    speakFlashcard('back');
  }
}

function rateFlashcard(rating) {
  stopSpeech();
  const card = fcQueue[fcIdx];
  if (!card) return;
  state.stageLastStudied[card.stage] = Date.now();
  state.daily.cardsOrRight = (state.daily.cardsOrRight || 0) + 1;

  if (rating === 'again') {
    state.flashStatus[card.id] = 'learning';
    fcQueue.splice(Math.min(fcQueue.length, fcIdx + 3), 0, card);
    playTone('bad');
    showToast('沒關係！已幫你排在 2 張後再溫一次，很快就能記實 💪', 'primary');
    saveState();
  } else if (rating === 'learning') {
    if (state.flashStatus[card.id] !== 'mastered') state.flashStatus[card.id] = 'learning';
    playTone('good');
    addXp(5);
  } else if (rating === 'mastered') {
    const was = state.flashStatus[card.id] === 'mastered';
    state.flashStatus[card.id] = 'mastered';
    playTone('good');
    addXp(was ? 4 : 12, was ? '' : '太棒了！又記熟一張閃卡！');
  }
  fcFlipped = false;
  fcIdx++;
  if (fcIdx >= fcQueue.length) {
    rebuildFlashcardQueue();
    launchConfetti();
    showToast('🎉 本輪閃卡全數溫習完畢，大腦記憶力又升級啦！', 'success');
  }
  render();
}

// -------------------- VIEW 4: QUIZZES & BOSS WITH VOICE & POSITIVE FEEDBACK --------------------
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
    questions: qs, idx: 0, selected: null, score: 0, combo: 0, maxCombo: 0, hearts: null, finished: false, wrongInRun: [], feedbackMsg: ''
  };
  switchTab('quiz');
}

function startBossQuiz() {
  const qs = shuffle(QUIZ_BANK).slice(0, 15).map(buildShuffledQuestion);
  quizSession = {
    mode: 'boss', stageId: null,
    title: '👑 終極中史狀元 Boss 戰（全六關隨機 15 題）',
    questions: qs, idx: 0, selected: null, score: 0, combo: 0, maxCombo: 0, hearts: 5, finished: false, wrongInRun: [], feedbackMsg: ''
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
    questions: qs, idx: 0, selected: null, score: 0, combo: 0, maxCombo: 0, hearts: null, finished: false, wrongInRun: [], feedbackMsg: ''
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
            <h2 class="text-lg font-extrabold" style="margin:0;">⚔️ 選擇闖關測驗</h2>
            <p class="text-sm text-muted" style="margin:4px 0 0;">共 ${QUIZ_BANK.length} 題精選題庫（支援語音讀題＋讀解析）。答錯不是失敗，而是幫你提早找出考試陷阱！</p>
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
    const grade = pct >= 90 ? '🌟 甲等（狀元級表現！超強！）'
                : pct >= 75 ? '✨ 乙等（掌握得好好，離滿分只差一步！）'
                : pct >= 60 ? '👍 丙等（順利過關！重溫幾題錯題就會更高分！）'
                : '🌱 成長起步！你剛剛成功找出弱點，去錯題診療室練完一定大躍進！';

    return `
      <div class="stack-md animate-pop">
        <section class="card card-pad text-center stack-sm" style="padding:28px 20px;">
          <div style="font-size:44px;">${pct >= 80 ? '🏆' : pct >= 60 ? '🎯' : '🌱'}</div>
          <div class="text-xs font-bold text-primary">${quizSession.title}</div>
          <h2 class="text-2xl font-extrabold tabular" style="margin:0;">${quizSession.score} / ${total} 題（${pct}%）</h2>
          <div class="text-base font-bold">${grade}</div>
          ${quizSession.mode === 'stage' ? `<div class="text-2xl text-warning" style="letter-spacing:4px;">${[1,2,3].map(n => n <= stars ? '★' : '☆').join('')}</div>` : ''}
          <div class="row-wrap text-sm text-muted" style="justify-content:center; gap:16px;">
            <span>最高連擊：🔥 ${quizSession.maxCombo}</span>
            <span>本場發現錯題：${quizSession.wrongInRun.length} 條</span>
          </div>
          <div class="row-wrap" style="justify-content:center; padding-top:8px;">
            ${quizSession.wrongInRun.length > 0 ? `<button onclick="startMistakeQuiz()" class="btn btn-error btn-lg">🏥 趁熱修復錯題 (${getActiveWrongIds().length})</button>` : ''}
            <button onclick="${quizSession.mode === 'stage' ? `startStageQuiz(${quizSession.stageId})` : quizSession.mode === 'boss' ? 'startBossQuiz()' : 'startMistakeQuiz()'}" class="btn btn-primary btn-lg">再戰一次</button>
            <button onclick="quizSession=null; render();" class="btn btn-subtle btn-lg">返回關卡列表</button>
          </div>
        </section>

        ${quizSession.wrongInRun.length > 0 ? `
          <section class="card card-pad stack-sm">
            <h3 class="text-base font-extrabold text-primary" style="margin:0;">💡 本場錯題寶藏（看懂這些就能進步！）</h3>
            ${quizSession.wrongInRun.map(w => `
              <div class="subtle-box row-between" style="padding:13px 15px;">
                <div style="flex:1; min-width:220px;">
                  <div class="text-base font-bold">${escapeHtml(w.q)}</div>
                  <div class="text-sm text-success font-bold" style="margin-top:4px;">正確答案：${escapeHtml(w.correctText)}</div>
                  <div class="text-sm text-muted" style="margin-top:3px;">${escapeHtml(w.explain)}</div>
                  <div class="text-sm text-primary font-bold" style="margin-top:3px;">💡 ${escapeHtml(w.tip)}</div>
                </div>
                <button onclick="speakMistake('${w.id}')" class="btn-speak">🔊 聽解析</button>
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
            <button onclick="stopSpeech(); quizSession=null; render();" class="btn btn-sm btn-subtle">退出</button>
          </div>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${progressPct}%"></div></div>
      </section>

      <section class="card card-pad stack-md">
        <div class="row-between">
          <div class="row-wrap">
            <span class="tag tint-primary text-primary">第${q.stage}關・${typeLabel}</span>
            ${wrongInfo && !wrongInfo.mastered ? `<span class="tag tint-warning text-warning">錯題修復中（連對 ${wrongInfo.streak || 0}/2）</span>` : ''}
          </div>
          <button onclick="speakCurrentQuiz('q')" class="btn-speak">🔊 朗讀題目</button>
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
          <div class="${quizSession.selected === q.correctIdx ? 'tint-success' : 'tint-warning'} animate-pop row-between" style="padding:15px 16px; border-radius:14px;">
            <div class="text-sm" style="flex:1; min-width:220px;">
              <div class="font-extrabold">${escapeHtml(quizSession.feedbackMsg)}</div>
              <div style="margin-top:5px;">${escapeHtml(q.explain)}</div>
              <div class="font-bold text-primary" style="margin-top:5px;">💡 記憶提示：${escapeHtml(q.tip)}</div>
            </div>
            <button onclick="speakCurrentQuiz('explain')" class="btn-speak">🔊 聽解析</button>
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
  stopSpeech();
  if (!quizSession || quizSession.selected !== null) return;
  const q = quizSession.questions[quizSession.idx];
  quizSession.selected = oi;
  const isCorrect = oi === q.correctIdx;

  if (isCorrect) {
    quizSession.score++;
    quizSession.combo++;
    quizSession.feedbackMsg = '✅ ' + randomFrom(PRAISE_CORRECT);
    if (quizSession.combo > quizSession.maxCombo) quizSession.maxCombo = quizSession.combo;
    if (quizSession.combo > state.maxCombo) state.maxCombo = quizSession.combo;
    playTone('good');
    addXp(quizSession.combo >= 3 ? 15 : 10, quizSession.combo >= 3 ? `連擊 x${quizSession.combo}！超專注！` : '');
  } else {
    quizSession.combo = 0;
    quizSession.feedbackMsg = '💡 ' + randomFrom(PRAISE_GROWTH_WRONG);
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
  stopSpeech();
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
      state.stageLastStudied[quizSession.stageId] = Date.now();
      if (stars > (state.stageStars[quizSession.stageId] || 0)) state.stageStars[quizSession.stageId] = stars;
      if (pct > (state.stageBest[quizSession.stageId] || 0)) state.stageBest[quizSession.stageId] = pct;
      if (stars >= 2) { playTone('win'); launchConfetti(); addXp(30, '關卡高分通關獎勵！'); }
    } else if (quizSession.mode === 'boss') {
      if (pct > state.bossBest) state.bossBest = pct;
      if (pct >= 80) { playTone('win'); launchConfetti(); addXp(60, '終極 Boss 戰榮獲狀元級表現！'); }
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
        <p class="text-sm text-muted" style="margin:4px 0 0;">邊玩邊記人名、成語、措施與歷史先後次序，每次通關即獎 +45 XP！</p>
      </section>

      <section class="stack-sm">
        <h3 class="text-base font-extrabold text-primary" style="margin:0;">🔗 歷史配對連連看（4 大主題）</h3>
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
                  <p class="text-sm text-muted" style="margin:0;">${r.desc}</p>
                </div>
                <button onclick="startMatchRound('${r.id}')" class="btn btn-primary btn-block">${won ? '再玩一次' : '開始配對 →'}</button>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <section class="stack-sm">
        <h3 class="text-base font-extrabold text-primary" style="margin:0;">⏳ 歷史時序排排看（3 大脈絡）</h3>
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
                  <h4 class="text-base font-extrabold" style="margin:0;">${r.title}</h4>
                  <p class="text-sm text-muted" style="margin:0;">${r.desc}</p>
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
        <div class="row-wrap text-sm">
          <span>已配對：${matchedCount} / ${total}</span>
          <span class="text-muted">嘗試失誤：${s.mistakes}</span>
          <button onclick="gameView='menu'; render();" class="btn btn-sm btn-subtle">返回</button>
        </div>
      </section>

      ${allDone ? `
        <section class="card card-pad tint-success text-center stack-sm" style="padding:30px 20px;">
          <div style="font-size:44px;">🎊</div>
          <h3 class="text-lg font-extrabold" style="margin:0;">完美配對通關！記憶力超強！</h3>
          <p class="text-sm text-muted" style="margin:0;">共配對 ${total} 組，失誤次數：${s.mistakes} 次。</p>
          <div class="row-wrap" style="justify-content:center;">
            <button onclick="startMatchRound('${s.round.id}')" class="btn btn-primary">再玩一次</button>
            <button onclick="gameView='menu'; render();" class="btn btn-subtle">回小遊戲選單</button>
          </div>
        </section>
      ` : `
        <div class="text-sm text-muted">玩法：先點左欄任一張卡片，再點右欄對應的正確答案即可配對！</div>
        <div class="grid-match">
          <div class="stack-sm">
            ${s.lefts.map(item => {
              const isMatched = !!s.matched[item.idx];
              const isSel = s.selectedLeft === item.idx;
              const isWrong = s.wrongPair && s.wrongPair.l === item.idx;
              const cls = isMatched ? 'tint-success text-success' : isWrong ? 'tint-error animate-shake' : isSel ? 'btn-primary' : 'card';
              return `<button onclick="pickMatchLeft(${item.idx})" ${isMatched ? 'disabled' : ''} class="${cls} text-sm" style="width:100%; min-height:66px; padding:13px; border-radius:14px; text-align:left; font-weight:700;">${isMatched ? '✓ ' : ''}${escapeHtml(item.text)}</button>`;
            }).join('')}
          </div>
          <div class="stack-sm">
            ${s.rights.map(item => {
              const isMatched = !!s.matched[item.idx];
              const isWrong = s.wrongPair && s.wrongPair.r === item.idx;
              const cls = isMatched ? 'tint-success text-success' : isWrong ? 'tint-error animate-shake' : 'card';
              return `<button onclick="pickMatchRight(${item.idx})" ${isMatched ? 'disabled' : ''} class="${cls} text-sm" style="width:100%; min-height:66px; padding:13px; border-radius:14px; text-align:left;">${isMatched ? '✓ ' : ''}${escapeHtml(item.text)}</button>`;
            }).join('')}
          </div>
        </div>
      `}
    </div>
  `;
}

function pickMatchLeft(idx) { matchSession.selectedLeft = idx; matchSession.wrongPair = null; render(); }

function pickMatchRight(idx) {
  if (matchSession.selectedLeft === null) { showToast('請先點選左邊的題目卡片！', 'primary'); return; }
  if (matchSession.selectedLeft === idx) {
    matchSession.matched[idx] = true;
    matchSession.selectedLeft = null;
    matchSession.wrongPair = null;
    playTone('good');
    if (Object.keys(matchSession.matched).length === matchSession.round.pairs.length) {
      state.gamesWon[matchSession.round.id] = true;
      playTone('win');
      launchConfetti();
      addXp(45, '配對連連看完美通關！');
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
          <div class="text-sm text-muted">${s.round.desc}</div>
        </div>
        <button onclick="gameView='menu'; render();" class="btn btn-sm btn-subtle">返回</button>
      </section>

      <div class="stack-sm">
        ${s.order.map((item, idx) => {
          const ok = s.checked && item.id === correctIds[idx];
          const bad = s.checked && item.id !== correctIds[idx];
          const cls = ok ? 'tint-success' : bad ? 'tint-error' : 'card';
          return `
            <div class="${cls}" style="padding:13px 15px; border-radius:14px; display:flex; align-items:center; gap:12px;">
              <span class="option-letter">${idx + 1}</span>
              <div class="text-base font-bold" style="flex:1;">${escapeHtml(item.text)}</div>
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
          <div class="text-lg font-extrabold text-success">🎉 時序完全正確！你對這段歷史脈絡瞭如指掌！</div>
          <div class="row-wrap" style="justify-content:center;">
            <button onclick="startTimelineRound('${s.round.id}')" class="btn btn-primary">再排一次</button>
            <button onclick="gameView='menu'; render();" class="btn btn-subtle">回小遊戲選單</button>
          </div>
        </section>
      ` : `
        <div class="row-between">
          <span class="text-sm text-muted">${s.checked ? '紅色項目位置微調一下就全對啦，加油！' : '由最早發生（1）排到最遲發生（6）'}</span>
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
    launchConfetti();
    addXp(45, '歷史時序排排看全對！');
  } else {
    playTone('bad');
    showToast('已經好接近啦！調整紅色幾步的位置再試試 💪', 'primary');
  }
  render();
}

// -------------------- VIEW 6: MISTAKE CLINIC WITH VOICE --------------------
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
          <h2 class="text-lg font-extrabold" style="margin:0;">🏥 錯題重溫診療室（變強秘密基地）</h2>
          <p class="text-sm text-muted" style="margin:0;">錯題是最寶貴的加分機會！在特訓中<strong>連續答對 2 次</strong>即可成功修復畢業並獲 +25 XP！點「🔊」還可以聽真人朗讀解析。</p>
          ${weakestStage ? `<div class="text-sm font-bold text-primary">📌 貼心診斷：目前最值得先攻克 <strong>${weakestStage.code}・${weakestStage.title}</strong>（${maxErr} 條錯題）</div>` : ''}
        </div>
        <div class="row-wrap">
          <button onclick="startMistakeQuiz()" class="btn ${activeIds.length === 0 ? 'btn-subtle' : 'btn-primary'} btn-lg">🚑 開始錯題修復特訓 (${activeIds.length})</button>
          ${weakestStage ? `<button onclick="openGuide(${weakestStage.id}, 0)" class="btn btn-subtle btn-lg">重讀弱點關卡</button>` : ''}
        </div>
      </section>

      <section class="stack-sm">
        <h3 class="text-base font-extrabold text-error" style="margin:0;">待修復錯題（${activeIds.length} 條）</h3>
        ${activeIds.length === 0 ? `
          <div class="card card-pad text-center stack-sm" style="padding:36px 20px;">
            <div style="font-size:38px;">✨</div>
            <div class="text-lg font-extrabold">好厲害！目前沒有待修復的錯題！</div>
            <div class="text-sm text-muted">去「闖關測驗」或「Boss 戰」挑戰自己，任何需要加強的題目都會自動收錄在這裡。</div>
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
                  <button onclick="speakMistake('${qid}')" class="btn-speak">🔊 聽題與解析</button>
                  <button onclick="markWrongMastered('${qid}')" class="btn btn-sm btn-subtle">標記已掌握</button>
                </div>
              </div>
              <div class="text-base font-extrabold">${escapeHtml(q.q)}</div>
              <div class="tint-success" style="padding:13px 15px; border-radius:12px;">
                <div class="text-sm font-bold text-success">正確答案：${escapeHtml(q.options[q.answer])}</div>
                <div class="text-sm" style="margin-top:4px;">${escapeHtml(q.explain)}</div>
                <div class="text-sm text-primary font-bold" style="margin-top:4px;">💡 ${escapeHtml(q.tip)}</div>
              </div>
            </article>
          `;
        }).join('')}
      </section>

      ${healedIds.length > 0 ? `
        <section class="stack-sm">
          <h3 class="text-base font-extrabold text-success" style="margin:0;">✅ 已成功克服畢業（${healedIds.length} 條）</h3>
          ${healedIds.map(qid => {
            const q = findQuestionById(qid);
            if (!q) return '';
            return `
              <div class="subtle-box row-between" style="padding:12px 15px;">
                <div class="text-sm" style="flex:1; min-width:0;"><strong class="text-success">[第${q.stage}關]</strong> ${escapeHtml(q.q)}</div>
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
    state.daily.healedToday = (state.daily.healedToday || 0) + 1;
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
// 8. BOOTSTRAP
// =========================================================================
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {};
}
initTheme();
rebuildFlashcardQueue();
updateHud();
render();
if (!state.onboarded) {
  openOnboarding();
}
initCloud();
