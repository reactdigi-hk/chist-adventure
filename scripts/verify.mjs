import fs from 'fs';
import path from 'path';
import assert from 'assert';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const root = process.cwd();

// 1. Validate JS syntax for data.js, dialogues.js, and app.js
const dataJs = fs.readFileSync(path.join(root, 'data.js'), 'utf8');
const dialoguesJs = fs.readFileSync(path.join(root, 'dialogues.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');
new Function(dataJs);
new Function(dialoguesJs);
new Function(appJs);
console.log('✓ Frontend JS syntax (data.js, dialogues.js & app.js) OK');

// 2. Validate curriculum & dialogue integrity
const data = new Function(
  dataJs + '\n' + dialoguesJs + '\nreturn { STAGES, FLASHCARDS, QUIZ_BANK, MATCH_ROUNDS, TIMELINE_ROUNDS, BADGES, STUDY_PLAN_7DAYS, STEP_DIALOGUES, HERO_ROSTER, SPEAKER_HERO_MAP, VOICE_PROFILE_META };'
)();
assert.strictEqual(data.STAGES.length, 6, 'Expected 6 stages');
assert.strictEqual(data.FLASHCARDS.length, 42, 'Expected 42 flashcards');
assert.strictEqual(data.QUIZ_BANK.length, 66, 'Expected 66 quiz questions');
assert.strictEqual(data.STUDY_PLAN_7DAYS.length, 7, 'Expected 7-day study plan');
for (const q of data.QUIZ_BANK) {
  assert(q.answer >= 0 && q.answer < q.options.length, `Invalid answer index in ${q.id}`);
}
for (const h of data.HERO_ROSTER) {
  const rel = h.img.replace(/^\//, '');
  assert(fs.existsSync(path.join(root, rel)), `Missing hero image asset: ${rel}`);
  assert(data.VOICE_PROFILE_META[h.voice], `Invalid hero voice profile for ${h.id}: ${h.voice}`);
}
let totalDialogueLines = 0;
for (const s of data.STAGES) {
  s.steps.forEach((st, idx) => {
    const key = `${s.id}_${idx}`;
    const dlg = data.STEP_DIALOGUES[key];
    assert(dlg && Array.isArray(dlg.lines) && dlg.lines.length >= 4, `Missing dialogue for ${key}`);
    for (const ln of dlg.lines) {
      const opens = (ln.text.match(/\{\{/g) || []).length;
      const closes = (ln.text.match(/\}\}/g) || []).length;
      assert.strictEqual(opens, closes, `Unbalanced cloze braces in dialogue ${key}: ${ln.text}`);
      const mapped = data.SPEAKER_HERO_MAP[ln.speaker];
      assert(mapped && fs.existsSync(path.join(root, mapped.img.replace(/^\//, ''))), `Missing mapped portrait for speaker ${ln.speaker}`);
      assert(data.VOICE_PROFILE_META[mapped.voice], `Invalid speaker voice profile for ${ln.speaker}: ${mapped.voice}`);
      totalDialogueLines++;
    }
  });
}
console.log(`✓ Curriculum, ${data.HERO_ROSTER.length} superhero portraits, hero male voices & 15 dialogues (${totalDialogueLines} lines) OK`);

// 3. Validate Vercel Serverless APIs
const healthHandler = require(path.join(root, 'api/health.js'));
const progressHandler = require(path.join(root, 'api/progress.js'));
const ttsHandler = require(path.join(root, 'api/tts.js'));

function makeMockRes() {
  const out = { statusCode: 200, headers: {}, body: null };
  out.setHeader = (k, v) => { out.headers[k] = v; };
  out.status = (c) => { out.statusCode = c; return out; };
  out.json = (obj) => { out.body = obj; return out; };
  out.send = (buf) => { out.body = buf; return out; };
  return out;
}

// Test /api/health without env vars
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_ANON_KEY;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const resHealth = makeMockRes();
healthHandler({ method: 'GET' }, resHealth);
assert.strictEqual(resHealth.statusCode, 200);
assert.strictEqual(resHealth.body.cloudEnabled, false);
console.log('✓ /api/health local fallback mode OK');

const resProgressNoEnv = makeMockRes();
await progressHandler({ method: 'GET', query: { code: 'ming' } }, resProgressNoEnv);
assert.strictEqual(resProgressNoEnv.statusCode, 503);
assert.strictEqual(resProgressNoEnv.body.error, 'cloud_not_configured');
console.log('✓ /api/progress graceful 503 when Supabase not configured OK');

// Test /api/tts validation & voice/rate profiles
const resTtsMissing = makeMockRes();
await ttsHandler({ method: 'GET', query: {} }, resTtsMissing);
assert.strictEqual(resTtsMissing.statusCode, 400);
assert.strictEqual(resTtsMissing.body.error, 'missing_text');
const resTtsPost = makeMockRes();
await ttsHandler({ method: 'POST', query: { text: '你好' } }, resTtsPost);
assert.strictEqual(resTtsPost.statusCode, 405);
const hkEmp = ttsHandler.resolveVoiceProfile('zh-HK', 'emperor');
assert.strictEqual(hkEmp.voice, 'zh-HK-WanLungNeural');
assert.strictEqual(hkEmp.pitch, '-18Hz');
const twWar = ttsHandler.resolveVoiceProfile('zh-TW', 'warlord');
assert.strictEqual(twWar.voice, 'zh-CN-YunjianNeural');
assert.strictEqual(ttsHandler.normalizeRate('1.6').ssml, '+60%');
assert.strictEqual(ttsHandler.normalizeRate('1.8').ssml, '+80%');
console.log('✓ /api/tts neural hero male voice profiles & fast rate validation OK');

// Test /api/health with env vars
process.env.SUPABASE_URL = 'https://demo.supabase.co';
process.env.SUPABASE_ANON_KEY = 'demo-anon-key';
const resHealthCloud = makeMockRes();
healthHandler({ method: 'GET' }, resHealthCloud);
assert.strictEqual(resHealthCloud.body.cloudEnabled, true);
assert.strictEqual(resHealthCloud.body.provider, 'supabase');
console.log('✓ /api/health cloud enabled detection OK');

console.log('\nALL CHECKS PASSED!');
