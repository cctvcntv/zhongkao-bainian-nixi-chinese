// 冒烟测试：启动临时数据库与独立端口，校验内容资产、学段隔离、学习闭环与关键接口
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.SMOKE_PORT) || 8795;
const dbPath = path.join(os.tmpdir(), `zhongkao-smoke-${Date.now()}.db`);
const base = `http://127.0.0.1:${port}`;

let pass = 0; let fail = 0;
const ok = (name) => { pass += 1; console.log(`  ✓ ${name}`); };
const bad = (name, detail) => { fail += 1; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); };
function expect(name, cond, detail) { cond ? ok(name) : bad(name, detail); }

const child = spawn(process.execPath, ['--no-warnings', 'server/index.js'], {
  cwd: root, env: { ...process.env, PORT: String(port), HOST: '127.0.0.1', APP_DB_PATH: dbPath }, stdio: ['ignore', 'pipe', 'pipe'],
});
child.stderr.on('data', (d) => { const s = String(d); if (!/ExperimentalWarning/.test(s)) process.stdout.write(`[server] ${s}`); });

async function waitUp() {
  for (let i = 0; i < 60; i += 1) {
    try { const r = await fetch(`${base}/api/health`); if (r.ok) return r.json(); } catch { /* retry */ }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('服务未在 15 秒内启动');
}

function client() {
  let cookie = '';
  return async (p, opts = {}) => {
    const r = await fetch(base + p, { ...opts, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...(opts.headers || {}) } });
    const sc = r.headers.getSetCookie?.() || [];
    if (sc.length) cookie = sc.map((c) => c.split(';')[0]).join('; ');
    const text = await r.text();
    let body; try { body = JSON.parse(text); } catch { body = { raw: text.slice(0, 200) }; }
    return { status: r.status, body };
  };
}

// 接口出于防泄题目的不返回选择/默写题的答案，判分测试从本地题库取标准答案（避免依赖当天轮换到的题型）
const answerKey = new Map();
for (const f of fs.readdirSync(path.join(root, 'data')).filter((x) => x.startsWith('practice') && x.endsWith('.json'))) {
  const j = JSON.parse(fs.readFileSync(path.join(root, 'data', f), 'utf8'));
  for (const q of j.questions || []) answerKey.set(q.id, q);
}

try {
  const health = await waitUp();
  console.log('\n【内容资产】');
  expect('背记卡 ≥ 100 条', health.recite >= 100, `当前 ${health.recite}`);
  expect('四学段齐全', health.stages === 4, `当前 ${health.stages}`);
  expect('精读 ≥ 6 篇', health.readings >= 6, `当前 ${health.readings}`);
  expect('题型攻略 ≥ 12 个', health.playbooks >= 12, `当前 ${health.playbooks}`);
  expect('知识点 30–40 个', health.syllabusPoints >= 30 && health.syllabusPoints <= 40, `当前 ${health.syllabusPoints}`);
  expect('必背篇目 ≥ 90 篇', health.poems >= 90, `当前 ${health.poems}`);
  expect('每日一练为 6 题（适配初中注意力）', health.dailyCount === 6);
  expect('学习方法 ≥ 8 个', health.methods >= 8, `当前 ${health.methods}`);
  expect('心态卡片 ≥ 6 张', health.mindset >= 6, `当前 ${health.mindset}`);

  const api = client();
  console.log('\n【鉴权】');
  const login = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'student', password: '123456' }) });
  expect('默认账号可登录', login.status === 200 && !!login.body.user);
  expect('默认学段为初三', login.body.user?.stage === 'g3', login.body.user?.stage);
  const wrong = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ username: 'student', password: 'bad' }) });
  expect('错误密码被拒绝', wrong.status === 400);

  console.log('\n【今日四环】');
  const today = await api('/api/today');
  expect('今日接口可用', today.status === 200);
  expect('四环齐全', (today.body.rings || []).length === 4);
  expect('今日一练为 6 题', (today.body.rings || []).find((r) => r.kind === 'practice')?.subtitle?.includes('6 题'));
  expect('返回学段结构说明', !!today.body.summary?.structureText);
  expect('返回专注自习室状态', !!today.body.focus?.pet);

  console.log('\n【背记与学段投放】');
  const meta = await api('/api/recite/meta');
  const kinds = (meta.body.kinds || []).map((k) => k.id);
  expect('10 类背记卡', kinds.length === 10, kinds.join(','));
  expect('含名著阅读', kinds.includes('mingzhu'));
  const recList = await api('/api/recite?limit=1');
  expect('小初衔接可用背记卡 ≥ 20 张', (recList.body.counts?.byStage?.chu?.total || 0) >= 20, `当前 ${recList.body.counts?.byStage?.chu?.total}`);
  const queue = await api('/api/study/queue?mode=new&limit=5');
  const first = queue.body.items?.[0]?.item;
  expect('新背队列可用', !!first);
  const rev = await api(`/api/recite/${first.id}/review`, { method: 'POST', body: JSON.stringify({ rating: 3, responseMs: 3200 }) });
  expect('复习评分成功', rev.status === 200 && !!rev.body.memory);

  const reg = await api('/api/auth/register', { method: 'POST', body: JSON.stringify({ username: `smoke_chu_${Date.now() % 100000}`, password: '123456', displayName: '小初', stage: 'chu' }) });
  expect('可注册小初衔接账号', reg.status === 200 && reg.body.user?.stage === 'chu');
  const chuQueue = await api('/api/study/queue?mode=new&limit=5');
  expect('小初衔接队列只含本学段及以下内容', (chuQueue.body.items || []).every((x) => x.item.stage === 'chu'));
  const chuPb = await api('/api/playbooks');
  expect('小初衔接看不到初三专属攻略', (chuPb.body.playbooks || []).filter((p) => p.forStage).every((p) => p.ownerStage !== 'g3' || p.isCommon));
  const blocked = await api('/api/practice/sets/pb-g3');
  expect('跨学段专项被拦截（404）', blocked.status === 404);
  const badStage = await api('/api/settings', { method: 'PUT', body: JSON.stringify({ stage: 'gaokao' }) });
  expect('非法学段被拒绝', badStage.status === 400);

  console.log('\n【练习与判分】');
  const daily = await api('/api/practice/sets/set-daily');
  const qs = daily.body.questions || [];
  expect('每日一练取到 6 题', qs.length === 6, `当前 ${qs.length}`);
  const answers = {};
  for (const q of qs) {
    const k = answerKey.get(q.id) || {};
    if (q.type === 'choice') answers[q.id] = { choice: k.answer };
    else if (q.type === 'fill') answers[q.id] = { text: k.answerText };
    else answers[q.id] = { self: true, text: k.answerText };
  }
  const sub = await api('/api/practice/sets/set-daily/submit', { method: 'POST', body: JSON.stringify({ answers, questionIds: qs.map((q) => q.id), durationMs: 90000 }) });
  expect('提交判分成功', sub.status === 200 && typeof sub.body.score === 'number');
  expect('按题库答案作答可拿满分', sub.body.score === qs.length, `得分 ${sub.body.score}/${sub.body.total}`);

  console.log('\n【精读 / 作文 / 攻略 / 地图】');
  expect('精读列表可用', (await api('/api/readings')).body.readings.length >= 6);
  const rd = await api('/api/readings/read-chun');
  expect('精读详情含检测题', rd.status === 200 && (rd.body.reading?.quiz || []).length >= 2);
  expect('未作答时不泄露答案', (rd.body.reading.quiz || []).every((q) => q.answer === undefined));
  const rsub = await api('/api/readings/read-chun/submit', { method: 'POST', body: JSON.stringify({ answers: [1, 1, 1], durationMs: 120000 }) });
  expect('精读提交判分', rsub.status === 200 && rsub.body.score === 3, JSON.stringify(rsub.body).slice(0, 120));
  expect('作文题库含范文', (await api('/api/essays')).body.samples.length >= 3);
  const pb = await api('/api/playbooks/pb-jishi');
  expect('记叙文攻略含模板', pb.status === 200 && (pb.body.playbook?.templates || []).length >= 1);
  const syl = await api('/api/syllabus');
  const sylPoints = (syl.body.modules || []).reduce((a, m) => a + (m.points || []).length, 0);
  expect('知识点地图可用', syl.status === 200 && sylPoints >= 20, `当前 ${sylPoints} 个知识点`);
  expect('知识点掌握度由真实记录计算', typeof syl.body.summary?.passed === 'number');

  console.log('\n【习惯与心态】');
  const focus = await api('/api/focus', { method: 'POST', body: JSON.stringify({ minutes: 25, mode: 'focus' }) });
  expect('专注记录成功', focus.status === 200 && focus.body.focus.pet.xp > 0);
  expect('宠物经验随专注增长', focus.body.focus.pet.totalMinutes === 25);
  expect('宠物形态索引与 4 阶段进化路线', focus.body.focus.pet.stageIndex === 0 && (focus.body.focus.pet.stages || []).length === 4);
  expect('学习方法含学段方案', !!(await api('/api/methods')).body.stagePlans?.g3);
  expect('心态卡片可用', (await api('/api/mindset')).body.cards.length >= 6);
  const feihua = await api('/api/feihua/pool?char=月');
  expect('飞花令取到含“月”的诗句', (feihua.body.lines || []).length >= 3);

  console.log('\n【数据闭环】');
  const stats = await api('/api/stats');
  expect('学情画像可用', stats.status === 200 && stats.body.skills?.length === 6);
  expect('六维名称适配初中', stats.body.skills.map((s) => s.name).join('/').includes('基础运用'));
  expect('预估分为 120 分制', stats.body.estimated <= 120);
  const plan = await api('/api/plan');
  expect('计划包含今日任务', (plan.body.todayTasks || []).length >= 3);
  const exp = await fetch(`${base}/api/export`, { headers: { cookie: '' } });
  expect('导出接口需登录', exp.status === 401);

  console.log(`\n结果：通过 ${pass} 项，失败 ${fail} 项`);
  process.exitCode = fail ? 1 : 0;
} catch (e) {
  console.error('冒烟测试异常：', e.message);
  process.exitCode = 1;
} finally {
  child.kill();
  await new Promise((r) => setTimeout(r, 600));
  for (const f of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`]) { try { fs.rmSync(f, { force: true }); } catch { /* ignore */ } }
}
