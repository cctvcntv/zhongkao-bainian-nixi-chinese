// 学习引擎：FSRS 间隔记忆、学段化队列、今日四环、精读/练习/作文、计划、学情画像、百日作战、专注自习室
import { db, getUserPrefs, RECITE, RECITE_MAP, RECITE_KINDS, READINGS, READING_MAP, PLAYBOOKS, PLAYBOOK_MAP, ESSAY_PROMPTS, PROMPT_MAP, ESSAY_SAMPLES, SAMPLE_MAP, PRACTICE_SETS, SET_MAP, QUESTIONS, QUESTION_MAP, FEIHUA, SYLLABUS, POEMS } from './db.js';
import { normalizeStage, stageMeta, stageLabel, allowedSetIds, setAllowedForStage, setOwnerStage, EXCLUSIVE_SETS, stageWeights } from './stages.js';

/* ============================== 日期工具 ============================== */
export function dateStr(d = new Date()) {
  const y = d.getFullYear(); const m = String(d.getMonth() + 1).padStart(2, '0'); const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function shiftDate(ds, n) {
  const d = new Date(`${ds}T12:00:00`); d.setDate(d.getDate() + n); return dateStr(d);
}
export function dayDiff(a, b) {
  const x = new Date(`${a}T12:00:00`).getTime(); const y = new Date(`${b}T12:00:00`).getTime();
  return Math.round((x - y) / 86400000);
}
export function weekLabel(date) { return ['日', '一', '二', '三', '四', '五', '六'][new Date(`${date}T12:00:00`).getDay()]; }
export function todayStr() { return dateStr(new Date()); }
function mondayOf(date) {
  const d = new Date(`${date}T12:00:00`); const w = d.getDay(); const diff = w === 0 ? -6 : 1 - w; d.setDate(d.getDate() + diff); return dateStr(d);
}
export function daysLeftOf(examDate) {
  return Math.max(0, dayDiff(examDate || '2027-06-16', todayStr()));
}

/* ============================== FSRS 风格记忆模型 ============================== */
export const FSRS = { DECAY: -0.5, FACTOR: 19 / 81, TARGET_RETENTION: 0.9 };
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const round = (x, n = 3) => Math.round(x * 10 ** n) / 10 ** n;

/** 幂律遗忘曲线：R(t) = (1 + 19/81 · t/S)^(-0.5)，t=S 时 R=0.9 */
export function retrievability(stability, elapsedDays) {
  const s = Math.max(0.05, Number(stability) || 0.05);
  const t = Math.max(0, Number(elapsedDays) || 0);
  return Math.pow(1 + FSRS.FACTOR * t / s, FSRS.DECAY);
}
export function ebbinghaus(stability, elapsedDays) {
  const s = Math.max(0.05, Number(stability) || 0.05);
  return Math.pow(0.9, Math.max(0, elapsedDays) / s);
}
export function intervalForRetention(stability, retention = 0.9) {
  const s = Math.max(0.05, Number(stability) || 0.05);
  return Math.max(0.25, (s / FSRS.FACTOR) * (Math.pow(retention, 1 / FSRS.DECAY) - 1));
}
export function intervalLabel(days) {
  const d = Number(days) || 0;
  if (d <= 10 / 1440) return '10 分钟';
  if (d < 1 / 24) return `${Math.max(1, Math.round(d * 1440))} 分钟`;
  if (d < 1) return `${Math.max(1, Math.round(d * 24))} 小时`;
  if (d < 10) return `${(Math.round(d * 10) / 10).toFixed(1).replace(/\.0$/, '')} 天`;
  return `${Math.round(d)} 天`;
}

/** rating: 1 忘记 / 2 模糊 / 3 认识 / 4 秒懂 */
export function schedule(mem, rating, now = new Date()) {
  const nowMs = now.getTime();
  const valid = rating >= 1 && rating <= 4 ? Math.round(rating) : 3;
  const isNew = !mem || !mem.reps;
  let S = isNew ? 0 : Number(mem.stability) || 0.4;
  let D = isNew ? 5 : Number(mem.difficulty) || 5;
  let reps = isNew ? 0 : Number(mem.reps) || 0;
  let lapses = isNew ? 0 : Number(mem.lapses) || 0;
  let R = 0;
  if (isNew) {
    S = [0.4, 1.2, 2.4, 4.5][valid - 1];
    D = clamp(5.5 - (valid - 3) * 1.3, 1, 10);
    reps = 1;
  } else {
    const lastMs = mem.last_review_at ? new Date(mem.last_review_at).getTime() : nowMs;
    const elapsed = Math.max(0, (nowMs - Math.max(lastMs, nowMs - 400 * 86400000)) / 86400000);
    R = retrievability(S, elapsed);
    reps += 1;
    if (valid === 1) {
      lapses += 1;
      D = clamp(D + 1.2, 1, 10);
      S = Math.max(0.25, S * 0.25);
    } else {
      const bonus = valid === 2 ? 0.9 : valid === 3 ? 1.3 : 1.9;
      const diffFactor = clamp((11 - D) / 6, 0.45, 1.6);
      const growth = 1 + bonus * Math.max(0.025, 1 - R) * 4 * diffFactor;
      S = clamp(S * growth, 0.3, 365);
      D = clamp(D + (valid === 2 ? 0.25 : valid === 4 ? -0.45 : 0), 1, 10);
    }
  }
  let intervalDays; let dueMs;
  if (valid === 1) { intervalDays = 10 / 1440; dueMs = nowMs + 10 * 60000; }
  else { intervalDays = Math.max(0.25, intervalForRetention(S, FSRS.TARGET_RETENTION)); dueMs = nowMs + intervalDays * 86400000; }
  const state = reps <= 1 ? 'learning' : (S >= 14 && reps >= 3 ? 'mastered' : 'review');
  return {
    state, stability: round(S), difficulty: round(D, 2), reps, lapses,
    intervalDays: round(intervalDays, 5), intervalLabel: valid === 1 ? '10 分钟' : intervalLabel(intervalDays),
    dueAt: new Date(dueMs).toISOString(), retrievabilityAtReview: round(R), rating: valid,
  };
}
export function previewRatings(mem) {
  const now = new Date(); const out = {};
  for (const r of [1, 2, 3, 4]) {
    const s = schedule(mem, r, now);
    out[r] = { label: s.intervalLabel, days: s.intervalDays, stability: s.stability, difficulty: s.difficulty };
  }
  return out;
}
export function memoryR(mem, nowMs = Date.now()) {
  if (!mem || !mem.reps) return 0;
  const last = mem.last_review_at ? new Date(mem.last_review_at).getTime() : nowMs;
  return retrievability(mem.stability, Math.max(0, (nowMs - last) / 86400000));
}

/* ============================== 每日记录与事件 ============================== */
const DAILY_FIELDS = new Set(['xp', 'rec_new', 'rec_review', 'readings', 'practice', 'essays', 'minutes', 'correct', 'total']);
export function bumpDaily(uid, patch, date = todayStr()) {
  db.prepare('INSERT OR IGNORE INTO daily(user_id,date) VALUES(?,?)').run(uid, date);
  const keys = Object.keys(patch).filter((k) => DAILY_FIELDS.has(k) && Number(patch[k]));
  if (!keys.length) return;
  const sets = keys.map((k) => `${k} = ${k} + ?`).join(', ');
  db.prepare(`UPDATE daily SET ${sets} WHERE user_id=? AND date=?`).run(...keys.map((k) => Math.round(Number(patch[k]))), uid, date);
}
export function getDaily(uid, date = todayStr()) {
  return db.prepare('SELECT * FROM daily WHERE user_id=? AND date=?').get(uid, date) || { user_id: uid, date, xp: 0, rec_new: 0, rec_review: 0, readings: 0, practice: 0, essays: 0, minutes: 0, correct: 0, total: 0 };
}
export function logActivity(uid, { kind, ref = '', correct = false, durationMs = 0, hour = new Date().getHours(), date = todayStr() }) {
  db.prepare('INSERT INTO activity(user_id,date,kind,ref,correct,duration_ms,hour,created_at) VALUES(?,?,?,?,?,?,?,?)')
    .run(uid, date, String(kind || 'study'), String(ref), correct ? 1 : 0, Math.max(0, Math.round(durationMs || 0)), Math.min(23, Math.max(0, hour)), new Date().toISOString());
}

/* ============================== 等级与连续学习 ============================== */
export function getTotalXp(uid) { return Number(db.prepare('SELECT COALESCE(SUM(xp),0) s FROM daily WHERE user_id=?').get(uid)?.s || 0); }
export function levelOf(xp) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  return { level, nextLevelXp: 50 * level * level, prevLevelXp: 50 * (level - 1) * (level - 1) };
}
export function getStreakInfo(uid) {
  const dates = db.prepare(`SELECT date FROM daily WHERE user_id=? AND (xp>0 OR rec_new>0 OR rec_review>0 OR readings>0 OR practice>0) ORDER BY date ASC`).all(uid).map((r) => r.date);
  const set = new Set(dates); const today = todayStr();
  let cursor = set.has(today) ? today : shiftDate(today, -1); let current = 0;
  while (set.has(cursor)) { current += 1; cursor = shiftDate(cursor, -1); }
  let best = 0; let run = 0; let prev = null;
  for (const d of dates) { if (prev && dayDiff(d, prev) === 1) run += 1; else run = 1; if (run > best) best = run; prev = d; }
  const mon = mondayOf(today);
  const weeklyActive = dates.filter((d) => d >= mon && d <= today).length;
  return { streakDays: current, bestStreak: best, weeklyActive, weekGoal: 5, totalActiveDays: dates.length };
}

/* ============================== 背诵队列与统计 ============================== */
const KIND_ORDER = { mingju: 0, shici: 1, xuci: 2, wenxue: 3, mingzhu: 4, chengyu: 5, ziyin: 6, yuyong: 7, changshi: 8, sucai: 9 };
const STAGE_RANK = { chu: 0, g1: 1, g2: 2, g3: 3 };
const itemRank = (it) => STAGE_RANK[it.stage] ?? 3;
export const RECITE_ORDERED = RECITE.slice().sort((a, b) => itemRank(a) - itemRank(b) || (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || (b.frequency || 0) - (a.frequency || 0) || String(a.id).localeCompare(String(b.id)));

/**
 * 按学段投放新内容（最近发展区原则）：
 * 初一学生的队列里不出现《出师表》，先把本学段 + 更低学段的内容排前面，
 * 避免「一上来就背不会的东西」造成的挫败与放弃。
 */
export function orderedForStage(stage) {
  const r = STAGE_RANK[normalizeStage(stage)] ?? 3;
  return RECITE
    .filter((it) => itemRank(it) <= r)
    .sort((a, b) => itemRank(b) - itemRank(a) || (KIND_ORDER[a.kind] ?? 9) - (KIND_ORDER[b.kind] ?? 9) || (b.frequency || 0) - (a.frequency || 0) || String(a.id).localeCompare(String(b.id)));
}

export function getMemoryRows(uid) { return db.prepare('SELECT * FROM item_memory WHERE user_id=?').all(uid); }
export function getMemoryRow(uid, itemId) { return db.prepare('SELECT * FROM item_memory WHERE user_id=? AND item_id=?').get(uid, itemId) || null; }
function itemState(row) { if (!row || !row.reps) return 'new'; return row.state || 'learning'; }
export function serializeMemory(row, nowMs = Date.now()) {
  if (!row) return null;
  return {
    state: itemState(row), stability: round(row.stability || 0), difficulty: round(row.difficulty || 5, 2), reps: row.reps || 0, lapses: row.lapses || 0,
    intervalDays: round(row.interval_days || 0, 3), intervalLabel: row.last_rating === 1 && row.interval_days < 0.02 ? '10 分钟' : intervalLabel(row.interval_days || 0),
    dueAt: row.due_at, lastReviewAt: row.last_review_at, lastRating: row.last_rating || 0, retrievability: round(memoryR(row, nowMs), 3),
  };
}

export function adaptNewTarget(uid, prefs, dueCount) {
  let base = clamp(Math.round(Number(prefs.new_per_day) || 6), 3, 12);
  const last7 = db.prepare('SELECT * FROM daily WHERE user_id=? AND date>=?').all(uid, shiftDate(todayStr(), -6));
  const total = last7.reduce((a, r) => a + (r.total || 0), 0);
  const correct = last7.reduce((a, r) => a + (r.correct || 0), 0);
  const acc = total >= 5 ? correct / total : null;
  if (dueCount >= 30) base = Math.min(base, 5);
  else if (dueCount >= 20) base = Math.min(base, 6);
  else if (dueCount <= 5) base += 1;
  if (acc !== null) { if (acc < 0.72) base -= 2; else if (acc > 0.86) base += 2; }
  if ((Number(prefs.daily_minutes) || 40) <= 20) base = Math.min(base, 6);
  return { target: clamp(base, 3, 12), reason: acc === null ? '首次使用，按默认节奏起步' : `近 7 天正确率 ${Math.round(acc * 100)}%，结合当前到期量自动调节` };
}

export function getReciteCounts(uid) {
  const rows = getMemoryRows(uid); const now = Date.now();
  let due = 0; let mastered = 0; let learning = 0; let review = 0; let rSum = 0;
  const byKind = {};
  for (const k of RECITE_KINDS) byKind[k.id] = { total: 0, tracked: 0, mastered: 0, due: 0 };
  for (const it of RECITE) if (byKind[it.kind]) byKind[it.kind].total += 1;
  for (const r of rows) {
    const st = itemState(r);
    if (st === 'mastered') mastered += 1; else if (st === 'review') review += 1; else learning += 1;
    if (r.due_at && new Date(r.due_at).getTime() <= now) due += 1;
    rSum += memoryR(r, now);
    const it = RECITE_MAP.get(r.item_id);
    if (it && byKind[it.kind]) {
      byKind[it.kind].tracked += 1;
      if (st === 'mastered') byKind[it.kind].mastered += 1;
      if (r.due_at && new Date(r.due_at).getTime() <= now) byKind[it.kind].due += 1;
    }
  }
  return { tracked: rows.length, due, mastered, learning, review, total: RECITE.length, avgRetention: rows.length ? rSum / rows.length : 0, byKind };
}

export function buildQueue(uid, prefs, { mode = 'mixed', limit = 16, kind = '' } = {}) {
  const now = Date.now();
  const rows = getMemoryRows(uid); const byId = new Map(rows.map((r) => [r.item_id, r]));
  const matchKind = (id) => !kind || RECITE_MAP.get(id)?.kind === kind;
  const dueRows = rows.filter((r) => r.due_at && new Date(r.due_at).getTime() <= now && matchKind(r.item_id)).sort((a, b) => new Date(a.due_at).getTime() - new Date(b.due_at).getTime());
  const daily = getDaily(uid);
  const targetInfo = adaptNewTarget(uid, prefs, dueRows.length);
  const newRemaining = Math.max(0, targetInfo.target - (daily.rec_new || 0));
  const newIds = [];
  for (const it of orderedForStage(prefs.stage)) { if (!byId.has(it.id) && matchKind(it.id)) newIds.push(it.id); }
  const lim = clamp(Number(limit) || 16, 1, 40);
  let ids = [];
  if (mode === 'review') ids = dueRows.slice(0, lim).map((r) => r.item_id);
  else if (mode === 'new') ids = newIds.slice(0, Math.min(lim, Math.max(newRemaining, 1)));
  else {
    const duePart = dueRows.slice(0, lim).map((r) => r.item_id);
    ids = [...duePart, ...newIds.slice(0, Math.min(Math.max(0, lim - duePart.length), Math.max(newRemaining, 0)))];
    if (!ids.length) ids = [...dueRows.slice(0, 5).map((r) => r.item_id), ...newIds.slice(0, 3)];
  }
  const items = ids.map((id) => {
    const data = RECITE_MAP.get(id); if (!data) return null;
    const row = byId.get(id) || null;
    return { item: data, isNew: !row, memory: row ? serializeMemory(row, now) : null, preview: previewRatings(row) };
  }).filter(Boolean);
  return { items, counts: { due: dueRows.length, newRemaining, newTarget: targetInfo.target, targetReason: targetInfo.reason, recNewToday: daily.rec_new || 0, recReviewToday: daily.rec_review || 0, totalTracked: rows.length } };
}

export function studyItem(uid, itemId, { rating = 3, responseMs = 0, hour = new Date().getHours() } = {}) {
  const data = RECITE_MAP.get(itemId);
  if (!data) { const e = new Error('条目不存在'); e.status = 404; throw e; }
  const row = getMemoryRow(uid, itemId);
  const now = new Date(); const isNew = !row || !row.reps;
  const next = schedule(row, rating, now); const nowIso = now.toISOString();
  if (isNew) {
    db.prepare(`INSERT INTO item_memory(user_id,item_id,state,stability,difficulty,reps,lapses,interval_days,due_at,last_review_at,last_rating,created_at,updated_at)
      VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?)`).run(uid, itemId, next.state, next.stability, next.difficulty, next.reps, next.lapses, next.intervalDays, next.dueAt, nowIso, next.rating, nowIso, nowIso);
  } else {
    db.prepare(`UPDATE item_memory SET state=?, stability=?, difficulty=?, reps=?, lapses=?, interval_days=?, due_at=?, last_review_at=?, last_rating=?, updated_at=? WHERE user_id=? AND item_id=?`)
      .run(next.state, next.stability, next.difficulty, next.reps, next.lapses, next.intervalDays, next.dueAt, nowIso, next.rating, nowIso, uid, itemId);
  }
  const good = next.rating >= 3;
  const xp = isNew ? (good ? 12 : 6) : (good ? 7 : 2);
  bumpDaily(uid, isNew ? { rec_new: 1, xp, correct: good ? 1 : 0, total: 1 } : { rec_review: 1, xp, correct: good ? 1 : 0, total: 1 });
  logActivity(uid, { kind: 'recite', ref: itemId, correct: good, durationMs: responseMs, hour });
  const saved = getMemoryRow(uid, itemId);
  return { memory: serializeMemory(saved, now.getTime()), preview: previewRatings(saved), result: next, xpEarned: xp, requeue: next.rating === 1, item: data };
}

export function pickTodayItem(uid) {
  const rows = getMemoryRows(uid); const byId = new Map(rows.map((r) => [r.item_id, r]));
  const pool = orderedForStage(getUserPrefs(uid).stage);
  const fresh = pool.find((it) => !byId.has(it.id));
  if (fresh) return { ...fresh, progress: null };
  const now = Date.now();
  const weakest = rows.slice().sort((a, b) => memoryR(a, now) - memoryR(b, now))[0];
  if (weakest && RECITE_MAP.get(weakest.item_id)) return { ...RECITE_MAP.get(weakest.item_id), progress: serializeMemory(weakest, now) };
  const seed = Math.abs(dayDiff(todayStr(), '2026-01-01')) % pool.length;
  return { ...pool[seed], progress: null };
}

export function forecastDue(uid, days = 7, nowMs = Date.now()) {
  const today = todayStr(); const out = [];
  for (let i = 0; i < days; i += 1) {
    const date = shiftDate(today, i);
    out.push({ date, label: i === 0 ? '今天' : i === 1 ? '明天' : `周${weekLabel(date)}`, due: 0, isToday: i === 0 });
  }
  const rows = db.prepare('SELECT due_at FROM item_memory WHERE user_id=? AND reps>0').all(uid);
  const index = new Map(out.map((o, i) => [o.date, i]));
  for (const r of rows) {
    if (!r.due_at) continue;
    const dueMs = new Date(r.due_at).getTime();
    const ds = dueMs <= nowMs ? today : dateStr(new Date(dueMs));
    if (index.has(ds)) out[index.get(ds)].due += 1;
  }
  return out;
}

function pickByDate(list, salt = 0) {
  if (!list.length) return null;
  const idx = Math.abs(dayDiff(todayStr(), '2026-01-01') + salt) % list.length;
  return list[idx];
}

/* ============================== 今日学习 ============================== */
export function getToday(uid) {
  const prefs = getUserPrefs(uid);
  const today = todayStr();
  const daily = getDaily(uid, today);
  const rc = getReciteCounts(uid);
  const now = Date.now();
  const dueNow = db.prepare('SELECT COUNT(*) c FROM item_memory WHERE user_id=? AND reps>0 AND due_at<=?').get(uid, new Date(now).toISOString()).c;
  const targetInfo = adaptNewTarget(uid, prefs, dueNow);
  const totalXp = getTotalXp(uid); const lv = levelOf(totalXp); const streak = getStreakInfo(uid);
  const stage = normalizeStage(prefs.stage);
  const stageInfoData = stageMeta(stage);
  const stats = getStats(uid, stage);
  const syllabus = getSyllabus(uid, stage);
  const reading = pickByDate(READINGS, 0);
  const stagePlaybooks = PLAYBOOKS.filter((p) => { const rs = p.stages && p.stages.length ? p.stages : ['all']; return rs.includes('all') || rs.includes(stage); });
  const playbook = pickByDate(stagePlaybooks.length ? stagePlaybooks : PLAYBOOKS, 2);
  const sample = pickByDate(ESSAY_SAMPLES, 4);
  const rings = [
    { kind: 'review', title: '间隔复习', done: daily.rec_review || 0, total: dueNow + (daily.rec_review || 0), minutes: Math.max(3, Math.round((dueNow + (daily.rec_review || 0)) * 0.4)), href: '/study?mode=review', cta: '开始复习', subtitle: '先花 5 分钟把快到期的名句、实词捞回来，比新学更划算' },
    { kind: 'new', title: '图景新背', done: Math.min(daily.rec_new || 0, targetInfo.target), total: targetInfo.target, minutes: Math.round(targetInfo.target * 1.4), href: '/study?mode=new', cta: '学习新条目', subtitle: targetInfo.reason },
    { kind: 'reading', title: '每日精读', done: (daily.readings || 0) > 0 ? 1 : 0, total: 1, minutes: reading?.minutes || 8, href: `/reading/${reading?.id || ''}`, cta: '开始精读', subtitle: `今日推荐：${reading?.title || ''}` },
    { kind: 'practice', title: '每日一练', done: (daily.practice || 0) > 0 ? 1 : 0, total: 1, minutes: 10, href: '/practice/set-daily', cta: '去练一组', subtitle: `按「${stageInfoData.label}」组卷 · 6 题（选择/默写/简答），做完即看解析` },
  ];
  const active = rings.filter((r) => r.total > 0);
  const progress = active.length ? Math.round(100 * active.reduce((a, r) => a + Math.min(1, r.done / r.total), 0) / active.length) : 0;
  const dueList = db.prepare('SELECT * FROM item_memory WHERE user_id=? AND reps>0 AND due_at<=? ORDER BY due_at ASC LIMIT 30').all(uid, new Date(now).toISOString())
    .map((r) => ({ ...RECITE_MAP.get(r.item_id), progress: serializeMemory(r, now) })).filter((x) => x.id).sort((a, b) => a.progress.retrievability - b.progress.retrievability).slice(0, 4);
  return {
    date: today,
    stage: { id: stage, ...stageInfoData },
    summary: {
      userName: prefs.user_name, examDate: prefs.exam_date, daysLeft: daysLeftOf(prefs.exam_date),
      streakDays: streak.streakDays, weeklyActive: streak.weeklyActive, weekGoal: streak.weekGoal,
      xp: totalXp, level: lv.level, nextLevelXp: lv.nextLevelXp, todayXp: daily.xp || 0,
      mastered: rc.mastered, tracked: rc.tracked, due: dueNow, newTarget: targetInfo.target, newRemaining: Math.max(0, targetInfo.target - (daily.rec_new || 0)),
      avgRetention: rc.avgRetention, estimated: stats.estimated, scoreLabel: stats.scoreLabel,
      reciteTotal: RECITE.length, readingTotal: READINGS.length, playbookTotal: PLAYBOOKS.length, sampleTotal: ESSAY_SAMPLES.length,
      stage, stageLabel: stageInfoData.label, stageFull: stageInfoData.full, structureText: stageInfoData.structureText, reciteNote: stageInfoData.reciteNote,
      syllabusPassed: syllabus.summary.passed, syllabusTotal: syllabus.summary.totalActive,
      poemsMastered: syllabus.summary.poems.mastered, poemsTotal: syllabus.summary.poems.total,
      grade: stageInfoData.grade, minutes: stageInfoData.minutes,
    },
    daily, rings, progress, target: targetInfo, dueList,
    todayItem: pickTodayItem(uid), todayReading: reading, todayPlaybook: playbook, todaySample: sample,
    forecast: forecastDue(uid, 7), prefs, focus: getFocusState(uid),
  };
}

/* ============================== 每日精读 ============================== */
function publicReading(r) {
  return { ...r, quiz: (r.quiz || []).map((q) => ({ q: q.q, options: q.options })) };
}
export function getReadingList(uid) {
  const rows = db.prepare('SELECT * FROM reading_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const byId = new Map();
  for (const r of rows) { if (!byId.has(r.reading_id)) byId.set(r.reading_id, []); byId.get(r.reading_id).push(r); }
  return READINGS.map((r) => {
    const list = byId.get(r.id) || [];
    const best = list.length ? Math.max(...list.map((x) => (x.total ? Math.round((x.score / x.total) * 100) : 0))) : null;
    return { id: r.id, category: r.category, title: r.title, author: r.author, subtitle: r.subtitle, minutes: r.minutes, tags: r.tags, lead: r.lead, palette: r.palette, scene: r.scene, quizCount: (r.quiz || []).length, attempts: list.length, best, lastAt: list[0]?.finished_at || null };
  });
}
export function getReading(uid, readingId) {
  const r = READING_MAP.get(readingId); if (!r) { const e = new Error('文章不存在'); e.status = 404; throw e; }
  const attempts = db.prepare('SELECT id, score, total, duration_ms, finished_at FROM reading_attempts WHERE user_id=? AND reading_id=? ORDER BY id DESC LIMIT 5').all(uid, readingId);
  return { reading: publicReading(r), attempts };
}
export function submitReading(uid, readingId, { answers = [], durationMs = 0, hour = new Date().getHours() } = {}) {
  const r = READING_MAP.get(readingId); if (!r) { const e = new Error('文章不存在'); e.status = 404; throw e; }
  const quiz = r.quiz || [];
  const detail = quiz.map((q, i) => {
    const picked = Number.isInteger(answers[i]) ? answers[i] : -1;
    return { q: q.q, options: q.options, picked, answer: q.answer, correct: picked === q.answer, explain: q.explain };
  });
  const score = detail.filter((d) => d.correct).length; const total = quiz.length;
  const nowIso = new Date().toISOString();
  db.prepare('INSERT INTO reading_attempts(user_id,reading_id,score,total,duration_ms,answers_json,finished_at) VALUES(?,?,?,?,?,?,?)')
    .run(uid, readingId, score, total, Math.max(0, Math.round(durationMs || 0)), JSON.stringify(answers), nowIso);
  const xp = 12 + score * 5;
  bumpDaily(uid, { readings: 1, xp, correct: score, total, minutes: Math.round((durationMs || 0) / 60000) });
  logActivity(uid, { kind: 'reading', ref: readingId, correct: score >= Math.ceil(total * 0.6), durationMs, hour });
  return { score, total, detail, xpEarned: xp };
}

/* ============================== 题型攻略 ============================== */
function pbStageInfo(p, stage) {
  const stages = p.stages && p.stages.length ? p.stages : ['all'];
  const isCommon = stages.includes('all');
  const ownerStage = isCommon ? '' : stages[0];
  return {
    stages, isCommon, ownerStage,
    ownerLabel: ownerStage ? stageLabel(ownerStage) : '',
    forStage: isCommon || stages.includes(stage),
  };
}
export function getPlaybooks(uid, stage) {
  const st = normalizeStage(stage || getUserPrefs(uid).stage);
  const progress = new Map(db.prepare('SELECT ref, COUNT(*) c, MAX(created_at) last FROM activity WHERE user_id=? AND kind=\'playbook\' GROUP BY ref').all(uid).map((r) => [r.ref, r]));
  const setsByPb = new Map();
  for (const q of QUESTIONS) for (const s of q.sets || []) { if (s === 'set-daily') continue; setsByPb.set(s, (setsByPb.get(s) || 0) + 1); }
  return PLAYBOOKS.map((p) => {
    const ri = pbStageInfo(p, st);
    return { id: p.id, order: p.order, section: p.section, title: p.title, badge: p.badge, genre: p.genre, summary: p.summary, plain: p.plain || '', abilities: p.abilities, mnemonic: p.mnemonic, drillCount: setsByPb.get(p.id) || 0, viewed: progress.has(p.id), lastAt: progress.get(p.id)?.last || null, ...ri };
  });
}
export function getPlaybook(uid, id, { markViewed = false, stage } = {}) {
  const p = PLAYBOOK_MAP.get(id); if (!p) { const e = new Error('攻略不存在'); e.status = 404; throw e; }
  const st = normalizeStage(stage || getUserPrefs(uid).stage);
  if (markViewed) logActivity(uid, { kind: 'playbook', ref: id, correct: true });
  const drill = QUESTIONS.filter((q) => (q.sets || []).includes(id)).length;
  return { playbook: p, drillCount: drill, hasSet: SET_MAP.has(id), ...pbStageInfo(p, st), stage: st };
}

/* ============================== 每日一练 / 专项训练 ============================== */
function normText(s) {
  return String(s || '').replace(/[\s\u3000，。；：、！？,.;:!?"'“”‘’（）()《》〈〉—\-…]/g, '').trim();
}
function publicQuestion(q) {
  // 选择题、默写题不发答案；简答题需要学生写完后对照参考答案自评，由前端隐藏在按钮之后
  return { id: q.id, section: q.section, type: q.type, stem: q.stem, options: q.options || undefined, template: q.template || '', difficulty: q.difficulty || 2, tags: q.tags || [], answerText: q.type === 'short' ? q.answerText : undefined };
}
function bucketSetIds(stage) { return stageMeta(stage).buckets.map(([id]) => id); }
export const DAILY_COUNT = 6;
/** 按学段结构组一份「每日一练」：同一学段同一天题目固定，不同日期轮换；6 题控制在 10 分钟内 */
export function buildDailySet(stage, date = todayStr()) {
  const st = normalizeStage(stage);
  const buckets = stageMeta(st).buckets;
  const seed = Math.abs(dayDiff(date, '2026-01-01'));
  const used = new Set(); const picked = [];
  let offset = 0;
  for (const [setId, count] of buckets) {
    const pool = QUESTIONS.filter((q) => (q.sets || []).includes(setId));
    if (!pool.length) continue;
    const start = (seed + offset * 5) % pool.length; offset += 1;
    let taken = 0;
    for (let i = 0; i < pool.length && taken < count; i += 1) {
      const q = pool[(start + i) % pool.length];
      if (used.has(q.id)) continue;
      used.add(q.id); picked.push(q); taken += 1;
    }
  }
  if (picked.length < DAILY_COUNT) {
    const fallback = QUESTIONS.filter((q) => (q.sets || []).includes('set-daily'));
    for (let i = 0; i < fallback.length && picked.length < DAILY_COUNT; i += 1) {
      const q = fallback[(seed + i) % fallback.length];
      if (!used.has(q.id)) { used.add(q.id); picked.push(q); }
    }
  }
  return picked.slice(0, DAILY_COUNT);
}
export function getPracticeSets(uid, stage) {
  const st = normalizeStage(stage || getUserPrefs(uid).stage);
  const rows = db.prepare('SELECT * FROM practice_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const bySet = new Map();
  for (const r of rows) { if (!bySet.has(r.set_id)) bySet.set(r.set_id, []); bySet.get(r.set_id).push(r); }
  const sets = PRACTICE_SETS.map((s) => {
    const list = bySet.get(s.id) || [];
    const count = s.id === 'set-daily' ? DAILY_COUNT : QUESTIONS.filter((q) => (q.sets || []).includes(s.id)).length;
    const best = list.length ? Math.max(...list.map((x) => (x.total ? Math.round((x.score / x.total) * 100) : 0))) : null;
    const owner = setOwnerStage(s.id);
    return { ...s, count, attempts: list.length, best, lastAt: list[0]?.created_at || null, ownerStage: owner, ownerLabel: owner ? stageLabel(owner) : '', forStage: setAllowedForStage(s.id, st) };
  });
  return { sets, stage: { id: st, ...stageMeta(st) } };
}
export function getPracticeSet(uid, setId, stage) {
  const st = normalizeStage(stage || getUserPrefs(uid).stage);
  const attempts = db.prepare('SELECT id, score, total, duration_ms, created_at FROM practice_attempts WHERE user_id=? AND set_id=? ORDER BY id DESC LIMIT 5').all(uid, setId);
  if (setId === 'set-daily') {
    const list = buildDailySet(st);
    const meta = stageMeta(st);
    return {
      set: { id: 'set-daily', title: '每日一练 · 学段组合', desc: `按「${meta.label}」结构组卷：${meta.structureText}`, count: list.length },
      questions: list.map(publicQuestion), attempts,
      stage: { id: st, label: meta.label, structureText: meta.structureText, reciteNote: meta.reciteNote },
    };
  }
  const s = SET_MAP.get(setId); if (!s) { const e = new Error('题组不存在'); e.status = 404; throw e; }
  if (!setAllowedForStage(setId, st)) {
    const owner = setOwnerStage(setId);
    const e = new Error(`「${s.title}」是${owner ? stageLabel(owner) : '其他学段'}专属专项，当前账号为${stageLabel(st)}；可在「设置」切换学段后再学`); e.status = 404; throw e;
  }
  const list = QUESTIONS.filter((q) => (q.sets || []).includes(setId));
  const owner = setOwnerStage(setId);
  return { set: { ...s, ownerStage: owner, ownerLabel: owner ? stageLabel(owner) : '', forStage: true }, questions: list.map(publicQuestion), attempts, stage: { id: st, label: stageLabel(st), structureText: stageMeta(st).structureText } };
}
export function submitPractice(uid, setId, { answers = {}, questionIds = null, durationMs = 0, hour = new Date().getHours(), stage } = {}) {
  const st = normalizeStage(stage || getUserPrefs(uid).stage);
  let list;
  if (setId === 'set-daily') {
    const allowed = new Set([...bucketSetIds(st), 'set-daily']);
    if (Array.isArray(questionIds) && questionIds.length) {
      list = questionIds.map((qid) => QUESTION_MAP.get(String(qid))).filter((q) => q && (q.sets || []).some((x) => allowed.has(x)));
    }
    if (!list || !list.length) list = buildDailySet(st);
  } else {
    const s = SET_MAP.get(setId); if (!s) { const e = new Error('题组不存在'); e.status = 404; throw e; }
    if (!setAllowedForStage(setId, st)) {
      const owner = setOwnerStage(setId);
      const e = new Error(`「${s.title}」是${owner ? stageLabel(owner) : '其他学段'}专属专项，当前账号为${stageLabel(st)}`); e.status = 404; throw e;
    }
    list = QUESTIONS.filter((q) => (q.sets || []).includes(setId));
  }
  if (!list.length) { const e = new Error('该题组暂无题目'); e.status = 400; throw e; }
  const detail = list.map((q) => {
    const a = answers[q.id] || {};
    let correct = false; let userValue = '';
    if (q.type === 'choice') {
      correct = Number(a.choice) === q.answer && Number.isInteger(Number(a.choice));
      userValue = Number.isInteger(Number(a.choice)) && a.choice !== null && a.choice !== undefined && a.choice !== '' ? String('ABCDEFG'[Number(a.choice)] || '') : '';
    } else if (q.type === 'fill') {
      const n = normText(a.text);
      const accepted = [q.answerText, ...(q.accept || [])].map(normText).filter(Boolean);
      correct = !!n && accepted.some((x) => x === n || (n.length >= 4 && (n.includes(x) || x.includes(n))));
      userValue = String(a.text || '');
    } else {
      correct = !!a.self;
      userValue = String(a.text || '');
    }
    return { id: q.id, type: q.type, stem: q.stem, options: q.options || [], answer: q.answer, answerText: q.answerText || '', explain: q.explain || '', template: q.template || '', correct, userValue };
  });
  const score = detail.filter((d) => d.correct).length; const total = detail.length;
  const nowIso = new Date().toISOString();
  db.prepare('INSERT INTO practice_attempts(user_id,set_id,score,total,duration_ms,answers_json,detail_json,created_at) VALUES(?,?,?,?,?,?,?,?)')
    .run(uid, setId, score, total, Math.max(0, Math.round(durationMs || 0)), JSON.stringify(answers), JSON.stringify(detail), nowIso);
  const xp = 8 + score * 4;
  bumpDaily(uid, { practice: 1, xp, correct: score, total, minutes: Math.round((durationMs || 0) / 60000) });
  logActivity(uid, { kind: 'practice', ref: setId, correct: score >= Math.ceil(total * 0.6), durationMs, hour });
  return { score, total, accuracy: total ? Math.round((score / total) * 100) : 0, detail, xpEarned: xp };
}

/* ============================== 作文工坊 ============================== */
export function getEssays(uid) {
  const attempts = db.prepare('SELECT sample_id, COUNT(*) c, MAX(created_at) last FROM essay_attempts WHERE user_id=? GROUP BY sample_id').all(uid);
  const bySample = new Map(attempts.map((a) => [a.sample_id, a]));
  return {
    prompts: ESSAY_PROMPTS,
    samples: ESSAY_SAMPLES.map((s) => ({ id: s.id, title: s.title, promptRef: s.promptRef, promptLabel: s.promptLabel, theme: s.theme, score: s.score, paragraphCount: String(s.essay || '').split(/\n+/).filter(Boolean).length, words: String(s.essay || '').replace(/\s/g, '').length, attempts: bySample.get(s.id)?.c || 0, lastAt: bySample.get(s.id)?.last || null })),
  };
}
export function getEssaySample(uid, id) {
  const s = SAMPLE_MAP.get(id); if (!s) { const e = new Error('范文不存在'); e.status = 404; throw e; }
  const prompt = PROMPT_MAP.get(s.promptRef) || null;
  const attempts = db.prepare('SELECT id, words, created_at FROM essay_attempts WHERE user_id=? AND sample_id=? ORDER BY id DESC LIMIT 3').all(uid, id);
  return { sample: s, prompt, attempts };
}
export function submitEssayAttempt(uid, sampleId, { content = '' } = {}) {
  const s = SAMPLE_MAP.get(sampleId); if (!s) { const e = new Error('范文不存在'); e.status = 404; throw e; }
  const words = String(content || '').replace(/\s/g, '').length;
  db.prepare('INSERT INTO essay_attempts(user_id,sample_id,words,content,created_at) VALUES(?,?,?,?,?)').run(uid, sampleId, words, String(content || '').slice(0, 20000), new Date().toISOString());
  bumpDaily(uid, { essays: 1, xp: 10 });
  logActivity(uid, { kind: 'essay', ref: sampleId, correct: true });
  return { ok: true, words, xpEarned: 10 };
}

/* ============================== 学习计划 ============================== */
function createPlanDay(uid, date, prefs, isToday) {
  const exists = db.prepare('SELECT COUNT(*) c FROM plan_tasks WHERE user_id=? AND date=?').get(uid, date).c;
  if (exists) return;
  const nowIso = new Date().toISOString();
  const now = Date.now();
  const dueCount = db.prepare('SELECT COUNT(*) c FROM item_memory WHERE user_id=? AND reps>0 AND due_at<=?').get(uid, new Date(now).toISOString()).c;
  const target = adaptNewTarget(uid, prefs, dueCount).target;
  const reading = pickByDate(READINGS, dayDiff(date, todayStr()));
  const rows = [
    { kind: 'review', title: `间隔复习 · 到期条目`, subtitle: dueCount > 0 ? `先清掉 ${dueCount} 个到期条目，趁记忆还在` : '今天没有到期条目，可提前巩固薄弱项', minutes: Math.max(3, Math.round(dueCount * 0.4)) || 4, target: Math.max(dueCount, 0), href: '/study?mode=review', priority: 1 },
    { kind: 'new', title: `图景新背 · ${target} 条`, subtitle: '看画面、读钩子、再评分，系统安排下次复习', minutes: Math.round(target * 1.4), target, href: '/study?mode=new', priority: 2 },
    { kind: 'reading', title: `每日精读 · ${reading?.title || ''}`, subtitle: reading?.author ? `${reading.author} · ${reading.category}` : '精选一篇，读思结合', minutes: reading?.minutes || 8, target: 1, href: `/reading/${reading?.id || ''}`, priority: 3 },
    { kind: 'practice', title: `每日一练 · 学段组合 ${DAILY_COUNT} 题`, subtitle: '选择/默写/简答混合，做完即看解析与答题模板', minutes: 10, target: 1, href: '/practice/set-daily', priority: 4 },
  ];
  const ins = db.prepare('INSERT INTO plan_tasks(user_id,date,kind,title,subtitle,minutes,target_count,href,priority,done,source,created_at) VALUES(?,?,?,?,?,?,?,?,?,0,?,?)');
  for (const r of rows) ins.run(uid, date, r.kind, r.title, r.subtitle, r.minutes, r.target, r.href, r.priority, 'adaptive', nowIso);
}
export function ensurePlan(uid, prefs, force = false) {
  const today = todayStr();
  if (force) db.prepare('DELETE FROM plan_tasks WHERE user_id=? AND date>=?').run(uid, today);
  for (let i = 0; i < 7; i += 1) createPlanDay(uid, shiftDate(today, i), prefs, i === 0);
}
function reconcileToday(uid) {
  const today = todayStr(); const daily = getDaily(uid, today);
  const tasks = db.prepare('SELECT * FROM plan_tasks WHERE user_id=? AND date=?').all(uid, today);
  for (const t of tasks) {
    let done = t.done;
    if (!done) {
      if (t.kind === 'review' && (daily.rec_review || 0) >= Math.max(1, t.target_count || 0)) done = 1;
      else if (t.kind === 'new' && (daily.rec_new || 0) >= Math.max(1, t.target_count || 0)) done = 1;
      else if (t.kind === 'reading' && (daily.readings || 0) >= 1) done = 1;
      else if (t.kind === 'practice' && (daily.practice || 0) >= 1) done = 1;
    }
    if (done && !t.done) db.prepare('UPDATE plan_tasks SET done=1, completed_at=? WHERE id=?').run(new Date().toISOString(), t.id);
  }
}
export function getPlan(uid) {
  const prefs = getUserPrefs(uid); const today = todayStr();
  ensurePlan(uid, prefs); reconcileToday(uid);
  const todayTasks = db.prepare('SELECT * FROM plan_tasks WHERE user_id=? AND date=? ORDER BY priority ASC, id ASC').all(uid, today);
  const days = []; let totalTasks = 0; let doneTasks = 0; let totalMinutes = 0;
  for (let i = 0; i < 7; i += 1) {
    const date = shiftDate(today, i);
    const tasks = db.prepare('SELECT * FROM plan_tasks WHERE user_id=? AND date=? ORDER BY priority ASC, id ASC').all(uid, date).map((t) => ({ ...t, done: !!t.done }));
    totalTasks += tasks.length; doneTasks += tasks.filter((t) => t.done).length;
    if (i > 0) totalMinutes += tasks.reduce((a, t) => a + (t.minutes || 0), 0);
    days.push({ date, week: weekLabel(date), dayNum: Number(date.slice(8, 10)), month: Number(date.slice(5, 7)), isToday: i === 0, tasks, minutes: tasks.reduce((a, t) => a + (t.minutes || 0), 0), done: tasks.filter((t) => t.done).length });
  }
  const overdue = db.prepare('SELECT COUNT(*) c FROM plan_tasks WHERE user_id=? AND date<? AND date>=? AND done=0').get(uid, today, shiftDate(today, -7)).c;
  return {
    today, days, todayTasks: todayTasks.map((t) => ({ ...t, done: !!t.done })),
    summary: {
      todayDone: todayTasks.filter((t) => t.done).length, todayTotal: todayTasks.length,
      weekDone: doneTasks, weekTotal: totalTasks,
      remainingMinutes: days.slice(1).reduce((a, d) => a + d.tasks.reduce((x, t) => x + (t.done ? 0 : t.minutes || 0), 0), 0) + todayTasks.filter((t) => !t.done).reduce((a, t) => a + (t.minutes || 0), 0),
      overdue, projectedWeekMinutes: totalMinutes + todayTasks.reduce((a, t) => a + (t.minutes || 0), 0),
    },
  };
}
export function togglePlanTask(uid, id, done) {
  const row = db.prepare('SELECT * FROM plan_tasks WHERE id=? AND user_id=?').get(id, uid);
  if (!row) { const e = new Error('任务不存在'); e.status = 404; throw e; }
  db.prepare('UPDATE plan_tasks SET done=?, completed_at=? WHERE id=?').run(done ? 1 : 0, done ? new Date().toISOString() : null, id);
  if (done) { bumpDaily(uid, { xp: 3 }); logActivity(uid, { kind: 'plan', ref: row.kind, correct: true }); }
  return db.prepare('SELECT * FROM plan_tasks WHERE id=?').get(id);
}

/* ============================== 统计、画像与推荐 ============================== */
export function getDailySeries(uid, days = 14) {
  const today = todayStr(); const start = shiftDate(today, -(days - 1));
  const rows = db.prepare('SELECT * FROM daily WHERE user_id=? AND date>=? ORDER BY date ASC').all(uid, start);
  const map = new Map(rows.map((r) => [r.date, r])); const out = [];
  for (let i = 0; i < days; i += 1) {
    const date = shiftDate(start, i); const r = map.get(date);
    out.push({ date, label: date.slice(5), xp: r?.xp || 0, recNew: r?.rec_new || 0, recReview: r?.rec_review || 0, readings: r?.readings || 0, practice: r?.practice || 0, essays: r?.essays || 0, minutes: r?.minutes || 0, correct: r?.correct || 0, total: r?.total || 0 });
  }
  return out;
}

const CATEGORY_OF_SET = {
  'set-daily': '综合',
  'pb-jishi': 'read', 'pb-shuoming': 'read', 'pb-yilun': 'read',
  'pb-wenyan': 'wenyan', 'pb-gushi': 'shige', 'pb-moju': 'accum',
  'pb-ziyin': 'yuyong', 'pb-bingju': 'yuyong', 'pb-zonghe': 'yuyong',
  'pb-mingzhu': 'accum', 'pb-wenxue': 'accum', 'pb-xiezuo': 'write',
  'pb-xiaochu': 'accum', 'pb-g1': 'read', 'pb-g2': 'read', 'pb-g3': 'write',
};
/** 按「题目所属题组」归因：每日一练（set-daily）里抽到的题也计入对应专项正确率 */
function practiceAccBySet(uid) {
  const out = new Map();
  const rows = db.prepare('SELECT detail_json FROM practice_attempts WHERE user_id=?').all(uid);
  for (const row of rows) {
    let detail = []; try { detail = JSON.parse(row.detail_json || '[]'); } catch { detail = []; }
    for (const d of detail) {
      const q = QUESTION_MAP.get(d.id); if (!q) continue;
      for (const sid of q.sets || []) {
        const a = out.get(sid) || { s: 0, t: 0 };
        a.t += 1; if (d.correct) a.s += 1; out.set(sid, a);
      }
    }
  }
  return out;
}
function accuracyByPractice(uid, cat, accBySet = practiceAccBySet(uid)) {
  let s = 0; let t = 0;
  const hitSets = [];
  for (const [sid, a] of accBySet.entries()) {
    if (CATEGORY_OF_SET[sid] === cat && a.t > 0) { s += a.s; t += a.t; hitSets.push(sid); }
  }
  return { acc: t ? s / t : null, count: hitSets.length, totalQ: t };
}

export function getStats(uid, stage) {
  const prefs = getUserPrefs(uid);
  const st = normalizeStage(stage || prefs.stage);
  const meta = stageMeta(st); const w = meta.weights;
  const daily = getDailySeries(uid, 14);
  const rc = getReciteCounts(uid);
  const totalXp = getTotalXp(uid); const lv = levelOf(totalXp); const streak = getStreakInfo(uid);
  const accRow = db.prepare('SELECT COALESCE(SUM(correct),0) c, COALESCE(SUM(total),0) t FROM daily WHERE user_id=?').get(uid);
  const accuracy = accRow.t >= 5 ? accRow.c / accRow.t : null;
  const readingRows = db.prepare('SELECT * FROM reading_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const readingAvg = readingRows.length ? readingRows.reduce((a, r) => a + (r.total ? r.score / r.total : 0), 0) / readingRows.length : null;
  const practiceRows = db.prepare('SELECT * FROM practice_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const practiceAvg = practiceRows.length ? practiceRows.reduce((a, r) => a + (r.total ? r.score / r.total : 0), 0) / practiceRows.length : null;
  const essayRows = db.prepare('SELECT * FROM essay_attempts WHERE user_id=? ORDER BY id DESC').all(uid);
  const wenyan = accuracyByPractice(uid, 'wenyan');
  const shige = accuracyByPractice(uid, 'shige');
  const yuyong = accuracyByPractice(uid, 'yuyong');
  const xiezuoAcc = accuracyByPractice(uid, 'write');
  const sucai = rc.byKind.sucai || { tracked: 0, mastered: 0, total: 1 };

  const reciteScore = clamp((rc.mastered + rc.learning * 0.35 + rc.review * 0.65) / Math.max(8, RECITE.length * 0.55), 0, 1);
  const writingScore = clamp((sucai.mastered + sucai.tracked * 0.3) / Math.max(3, sucai.total * 0.6) * 0.6 + (xiezuoAcc.acc ?? 0) * 0.25 + Math.min(0.15, essayRows.length * 0.05), 0, 1);
  const mkSkill = (key, name, value, detail) => ({ key, name, value: Math.round(value), detail, weight: Math.round(w[key] * 100), fullScore: Math.round(w[key] * 1200) / 10 });
  const skills = [
    mkSkill('accum', '积累', reciteScore * 100, `已掌握 ${rc.mastered} / ${RECITE.length} 条（含名著）`),
    mkSkill('reading', '阅读', (readingAvg ?? 0) * 100, readingRows.length ? `${readingRows.length} 篇精读检测` : '待测'),
    mkSkill('wenyan', '文言', (wenyan.acc ?? 0) * 100, wenyan.totalQ ? `已练 ${wenyan.totalQ} 题` : '待测'),
    mkSkill('shige', '古诗', (shige.acc ?? 0) * 100, shige.totalQ ? `已练 ${shige.totalQ} 题` : '待测'),
    mkSkill('yuyong', '基础运用', (yuyong.acc ?? 0) * 100, yuyong.totalQ ? `已练 ${yuyong.totalQ} 题` : '待测'),
    mkSkill('writing', '写作', writingScore * 100, essayRows.length ? `${essayRows.length} 次范文拆解` : (sucai.tracked ? `素材 ${sucai.mastered}/${sucai.total}` : '待测')),
  ];
  // 按学段结构的模块分值权重估算（120 分制）：小初衔接重积累，初三重阅读与写作
  const composite = (w.accum * reciteScore + w.reading * (readingAvg ?? 0) + w.wenyan * (wenyan.acc ?? 0) + w.shige * (shige.acc ?? 0) + w.yuyong * (yuyong.acc ?? 0) + w.writing * writingScore) * (0.93 + 0.07 * clamp(streak.totalActiveDays / 14, 0, 1));
  let estimated = Math.round(30 + 90 * composite);
  if (!rc.tracked && !readingRows.length && !practiceRows.length && !essayRows.length) estimated = 0;
  const scoreLabel = !estimated ? '完成首次学习后生成' : estimated < 60 ? '基础待夯实' : estimated < 78 ? '稳中求进' : estimated < 92 ? '中档突破期' : estimated < 102 ? '冲刺重点高中段位' : estimated < 110 ? '高分冲刺段位' : '顶尖水平';

  const weakItems = db.prepare('SELECT * FROM item_memory WHERE user_id=? AND reps>0 ORDER BY lapses DESC, stability ASC LIMIT 8').all(uid)
    .map((r) => ({ ...RECITE_MAP.get(r.item_id), progress: serializeMemory(r) })).filter((x) => x.id);
  const recentActivity = db.prepare('SELECT * FROM activity WHERE user_id=? ORDER BY id DESC LIMIT 14').all(uid);
  const readingHistory = readingRows.slice(0, 8).map((r) => ({ id: r.id, readingId: r.reading_id, title: READING_MAP.get(r.reading_id)?.title || r.reading_id, score: r.score, total: r.total, finishedAt: r.finished_at }));
  const practiceHistory = practiceRows.slice(0, 8).map((r) => ({ id: r.id, setId: r.set_id, title: SET_MAP.get(r.set_id)?.title || r.set_id, score: r.score, total: r.total, createdAt: r.created_at }));

  const result = {
    level: lv.level, xp: totalXp, nextLevelXp: lv.nextLevelXp, todayXp: getDaily(uid).xp || 0, streakDays: streak.streakDays, bestStreak: streak.bestStreak, weeklyActive: streak.weeklyActive, totalActiveDays: streak.totalActiveDays,
    daysLeft: daysLeftOf(prefs.exam_date), examDate: prefs.exam_date, targetScore: Number(prefs.target_score) || 120,
    recite: { ...rc, avgRetention: round(rc.avgRetention), dueNow: rc.due, byKind: Object.fromEntries(Object.entries(rc.byKind).map(([k, v]) => [k, { ...v }])) },
    accuracy: accuracy === null ? null : round(accuracy),
    practice: { attempts: practiceRows.length, avg: practiceAvg === null ? null : round(practiceAvg), byCategory: { wenyan, shige, yuyong, xiezuo: xiezuoAcc } },
    estimated, scoreLabel, skills, daily, weakItems, recentActivity, readingHistory, practiceHistory,
    totals: { readingAttempts: readingRows.length, practiceAttempts: practiceRows.length, essayAttempts: essayRows.length, feihuaSessions: db.prepare('SELECT COUNT(*) c FROM feihua_sessions WHERE user_id=?').get(uid).c },
    achievements: getAchievements(uid, { rc, daily, streak, readingRows, practiceRows, essayRows }),
    stage: { id: st, label: meta.label, full: meta.full, structureText: meta.structureText, reciteNote: meta.reciteNote, weights: w },
    poems: poemCoverage(uid),
  };
  result.recommendations = getRecommendations(uid, result);
  return result;
}

export function getAchievements(uid, ctx) {
  const { rc, daily, streak, readingRows, practiceRows, essayRows } = ctx;
  const totalNew = db.prepare('SELECT COALESCE(SUM(rec_new),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const totalReview = db.prepare('SELECT COALESCE(SUM(rec_review),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const feihuaLines = db.prepare('SELECT COALESCE(SUM(lines),0) s FROM feihua_sessions WHERE user_id=?').get(uid).s || 0;
  const list = [
    { id: 'first', title: '初次启程', desc: '完成第一次学习动作', unlocked: daily.some((d) => d.xp > 0) },
    { id: 'recite20', title: '背诵新芽', desc: '累计学习 20 条新内容', unlocked: totalNew >= 20 },
    { id: 'review30', title: '温故知新', desc: '累计完成 30 次间隔复习', unlocked: totalReview >= 30 },
    { id: 'mingju10', title: '默写达人', desc: '掌握 8 句以上名篇名句', unlocked: (rc.byKind.mingju?.mastered || 0) >= 8 },
    { id: 'read3', title: '精读三篇', desc: '完成 3 篇精读检测', unlocked: readingRows.length >= 3 },
    { id: 'practice3', title: '练题好手', desc: '完成 3 次每日/专项练习', unlocked: practiceRows.length >= 3 },
    { id: 'essay1', title: '范文拆解', desc: '完成 1 次范文学习记录', unlocked: essayRows.length >= 1 },
    { id: 'feihua10', title: '飞花令主', desc: '飞花令累计接出 10 句', unlocked: feihuaLines >= 10 },
    { id: 'streak7', title: '七日之约', desc: '连续学习 7 天', unlocked: streak.streakDays >= 7 },
    { id: 'xp300', title: '百日新芽', desc: '累计获得 300 XP', unlocked: getTotalXp(uid) >= 300 },
  ];
  return list;
}

export function getRecommendations(uid, stats) {
  const recs = [];
  const due = stats.recite.dueNow;
  if (due > 0) recs.push({ tone: 'amber', title: `先清掉 ${due} 个到期条目`, desc: '这些古诗文、字词的记忆保持率已低于 90%，现在复习最省时间；拖到明天，昨天背的就白背了。', href: '/study?mode=review', cta: '去复习' });
  else if (stats.recite.tracked === 0) recs.push({ tone: 'green', title: '从 6 张图景背记卡开始', desc: '先看画面、读钩子，再按真实感受评分。第一天的目标不是背多，是让系统认识你的记忆节奏。', href: '/study?mode=new', cta: '开始背诵' });
  else recs.push({ tone: 'green', title: '今日到期已清空，可以加一点新内容', desc: '记忆负荷低时加 2–4 条新内容，稳定性增长最快；别贪多，明天还要还。', href: '/study?mode=new', cta: '学新条目' });

  const kindOrder = ['mingju', 'shici', 'xuci', 'wenxue', 'mingzhu', 'chengyu', 'ziyin', 'yuyong', 'changshi', 'sucai'];
  const weakKind = kindOrder.map((k) => ({ k, v: stats.recite.byKind[k] })).filter((x) => x.v).sort((a, b) => (a.v.mastered / Math.max(1, a.v.total)) - (b.v.mastered / Math.max(1, b.v.total)))[0];
  if (weakKind) {
    const meta = RECITE_KINDS.find((k) => k.id === weakKind.k);
    recs.push({ tone: 'violet', title: `背记补一处：${meta?.name || weakKind.k}`, desc: `已掌握 ${weakKind.v.mastered}/${weakKind.v.total}，用「专项」模式集中过一遍，比零散翻书快得多。`, href: `/recite?kind=${weakKind.k}`, cta: '去专项' });
  }
  if (stats.totals.readingAttempts === 0) recs.push({ tone: 'blue', title: '做一次精读，打通输入', desc: '推荐《春》：朱自清写春天最经典的一篇，配批注式赏析与 3 道检测题。', href: '/reading/read-chun', cta: '开始精读' });
  else if (stats.totals.readingAttempts < 3) recs.push({ tone: 'blue', title: '本周精读还差一点', desc: '精读先看导读与注释，再读赏析，最后做题检测「读懂了没有」。一篇读透，胜过三篇泛读。', href: '/reading', cta: '挑一篇' });

  if (stats.totals.practiceAttempts === 0) recs.push({ tone: 'orange', title: '试一次每日一练', desc: `按「${stats.stage?.label || '初三'}」组卷 6 题，10 分钟内做完；做完立刻看解析与答题模板。`, href: '/practice/set-daily', cta: '去练一组' });
  else if (stats.totals.practiceAttempts < 5) recs.push({ tone: 'orange', title: '再练一组专项', desc: '按薄弱题型选专项：文言实词、记叙文概括、病句修改各来一组。', href: '/practice', cta: '选专项' });

  if (stats.totals.essayAttempts === 0) recs.push({ tone: 'teal', title: '读一篇标杆范文', desc: '看范文怎么开头、怎么把一个细节写透，再用自己的话仿写一段（150 字就够）。', href: '/essay', cta: '去作文工坊' });
  const stageHint = {
    chu: { tone: 'teal', title: '小初衔接：先补朗读与字词', desc: '初中第一篇文言文、第一篇长课文是两道坎。先把《论语》十二章读顺、把小学易错字清一遍，开学就轻松。', href: '/playbook/pb-xiaochu-yuwen', cta: '看衔接攻略' },
    g1: { tone: 'teal', title: '初一重点：记叙文 + 名著', desc: '记叙文占分最高，先把「概括事件、人物形象、句子赏析」三个题型练成条件反射；《朝花夕拾》《西游记》边读边记。', href: '/playbook/pb-jishi', cta: '看记叙文攻略' },
    g2: { tone: 'teal', title: '初二分水岭：说明文 + 文言实词', desc: '说明文考「说明方法 + 语言准确性」，文言实词考「一词多义」；这两块提分最快，先各练一组。', href: '/playbook/pb-shuoming', cta: '看说明文攻略' },
    g3: { tone: 'teal', title: '初三冲刺：作文升格 + 限时套练', desc: '初三不是学新东西，是把会的变成稳定拿分。先看「作文升格」攻略，再用限时套练校正时间分配。', href: '/playbook/pb-zuowen-shenge', cta: '看升格攻略' },
  }[stats.stage?.id];
  if (stageHint) recs.splice(Math.min(1, recs.length), 0, stageHint);
  return recs.slice(0, 4);
}

/* ============================== 统编必背篇目覆盖与知识地图 ============================== */
function poemItems(poem) {
  const keys = poem.keys && poem.keys.length ? poem.keys : [poem.name];
  return RECITE.filter((it) => it.kind === 'mingju' && keys.some((k) => `${it.source || ''} ${it.title || ''}`.includes(k)));
}
export function poemCoverage(uid, withDetails = false) {
  const rows = getMemoryRows(uid); const byId = new Map(rows.map((r) => [r.item_id, r]));
  let covered = 0; let mastered = 0; let started = 0;
  const byGroup = {};
  const details = [];
  for (const p of POEMS) {
    const items = poemItems(p);
    const states = items.map((it) => byId.get(it.id)).filter(Boolean);
    const isCovered = items.length > 0;
    const isStarted = states.length > 0;
    const isMastered = states.some((r) => r.state === 'mastered');
    if (isCovered) covered += 1; if (isStarted) started += 1; if (isMastered) mastered += 1;
    const g = byGroup[p.group] || (byGroup[p.group] = { total: 0, covered: 0, started: 0, mastered: 0 });
    g.total += 1; if (isCovered) g.covered += 1; if (isStarted) g.started += 1; if (isMastered) g.mastered += 1;
    if (withDetails) details.push({ name: p.name, author: p.author, group: p.group, stage: p.stage, covered: isCovered, started: isStarted, mastered: isMastered, items: items.length });
  }
  const out = { total: POEMS.length, covered, started, mastered, byGroup };
  if (withDetails) out.details = details;
  return out;
}

/** 考纲考点地图：按本卷结构计算每个考点的掌握度、通关状态与下一步建议 */
export function getSyllabus(uid, stage) {
  const st = normalizeStage(stage || getUserPrefs(uid).stage);
  const meta = stageMeta(st);
  const rc = getReciteCounts(uid);
  const setAcc = practiceAccBySet(uid);
  const essayCount = db.prepare('SELECT COUNT(*) c FROM essay_attempts WHERE user_id=?').get(uid).c;
  const readingRow = db.prepare('SELECT COUNT(*) c, AVG(CASE WHEN total>0 THEN CAST(score AS REAL)/total ELSE 0 END) a FROM reading_attempts WHERE user_id=?').get(uid);

  const points = (SYLLABUS.points || []).map((pt) => {
    const sts = pt.stages && pt.stages.length ? pt.stages : ['all'];
    const active = sts.includes('all') || sts.includes(st);
    let mastery = 0; const evidence = [];
    if (pt.sets && pt.sets.length) {
      let s = 0; let t = 0;
      for (const sid of pt.sets) { const a = setAcc.get(sid); if (a) { s += a.s; t += a.t; } }
      if (t > 0) { const acc = s / t; const conf = Math.min(1, t / 4); mastery = Math.max(mastery, acc * conf); evidence.push(`专项正确率 ${Math.round(acc * 100)}%（${t} 题）`); }
    }
    if (pt.reciteKinds && pt.reciteKinds.length) {
      let mastered = 0; let tracked = 0; let total = 0; let weighted = 0;
      for (const k of pt.reciteKinds) { const v = rc.byKind[k]; if (!v) continue; total += v.total; mastered += v.mastered; tracked += v.tracked; weighted += v.mastered + 0.35 * Math.max(0, v.tracked - v.mastered); }
      if (tracked > 0) { const ratio = clamp(weighted / Math.max(1, total * 0.55), 0, 1); mastery = Math.max(mastery, ratio); evidence.push(`已掌握 ${mastered}/${total} 条`); }
      else if (total > 0 && mastery === 0) evidence.push(`待开始（共 ${total} 条）`);
    }
    if (pt.readings && readingRow.c > 0) { mastery = Math.max(mastery, clamp((readingRow.a || 0), 0, 1)); evidence.push(`${readingRow.c} 篇精读检测`); }
    if (pt.key === 'xz-shenti' && essayCount > 0) { mastery = Math.max(mastery, Math.min(0.6, essayCount * 0.15)); evidence.push(`${essayCount} 次范文仿写`); }
    if (!active) { mastery = 0; }
    const status = !active ? 'excluded' : mastery >= 0.8 ? 'passed' : mastery > 0.02 ? 'learning' : 'todo';
    return {
      ...pt, active, mastery: Math.round(mastery * 100), status,
      evidence: evidence.length ? evidence.join('；') : (active ? '尚未开始' : `${stageLabel(sts[0])}专属考点，当前学段不考`),
    };
  });
  const modules = (SYLLABUS.modules || []).map((m) => {
    const ps = points.filter((p) => p.module === m.id);
    const activePs = ps.filter((p) => p.active);
    const mastery = activePs.length ? activePs.reduce((a, p) => a + p.mastery, 0) / activePs.length : 0;
    return { ...m, points: ps, total: ps.length, activeTotal: activePs.length, passed: activePs.filter((p) => p.status === 'passed').length, mastery: Math.round(mastery) };
  });
  const activePoints = points.filter((p) => p.active);
  const passed = activePoints.filter((p) => p.status === 'passed').length;
  const learning = activePoints.filter((p) => p.status === 'learning').length;
  const poems = poemCoverage(uid, true);
  const nextPoints = activePoints.filter((p) => p.status !== 'passed')
    .sort((a, b) => a.mastery - b.mastery || (b.frequency || 0) - (a.frequency || 0)).slice(0, 3)
    .map((p) => ({ id: p.id, name: p.name, mastery: p.mastery, module: p.module, plain: p.plain }));
  return {
    stage: { id: st, label: meta.label, full: meta.full, structureText: meta.structureText, reciteNote: meta.reciteNote },
    modules,
    summary: {
      totalActive: activePoints.length, passed, learning, todo: activePoints.length - passed - learning,
      mastery: activePoints.length ? Math.round(activePoints.reduce((a, p) => a + p.mastery, 0) / activePoints.length) : 0,
      poems: { total: poems.total, covered: poems.covered, started: poems.started, mastered: poems.mastered, byGroup: poems.byGroup },
      nextPoints,
    },
    poems,
    howTo: SYLLABUS.howTo || [],
  };
}

/* ============================== 记忆实验室 ============================== */
export function getMemoryLab(uid) {
  const now = Date.now(); const rows = getMemoryRows(uid); const rc = getReciteCounts(uid);
  const tracked = rows.filter((r) => r.reps > 0);
  const avgStability = tracked.length ? tracked.reduce((a, r) => a + (r.stability || 0), 0) / tracked.length : 1.5;
  const avgDifficulty = tracked.length ? tracked.reduce((a, r) => a + (r.difficulty || 5), 0) / tracked.length : 5;
  const days = Array.from({ length: 31 }, (_, i) => i);
  const S0 = 1.5; const reviewed = []; let lastReview = 0; let nextReview = S0; let curS = S0;
  for (const t of days) {
    if (t >= nextReview && t > 0) { lastReview = t; curS *= 1.35; nextReview = t + curS; reviewed.push({ t, r: 100 }); }
    else reviewed.push({ t, r: Math.round(retrievability(curS, t - lastReview) * 100) });
  }
  const curves = days.map((t) => ({
    t, day: `${t}天`, ebbinghaus: Math.round(ebbinghaus(S0, t) * 100), fsrs: Math.round(retrievability(S0, t) * 100),
    reviewed: reviewed.find((x) => x.t === t)?.r ?? 0, average: Math.round(retrievability(avgStability, t) * 100),
  }));
  const trackedView = tracked.map((r) => ({ ...RECITE_MAP.get(r.item_id), progress: serializeMemory(r, now), lapses: r.lapses || 0 })).filter((x) => x.id).sort((a, b) => a.progress.retrievability - b.progress.retrievability);
  const hourRows = db.prepare(`SELECT hour, COUNT(*) c, SUM(correct) ok, AVG(duration_ms) avg_ms FROM activity WHERE user_id=? AND kind IN ('recite','reading','practice','essay') GROUP BY hour`).all(uid);
  const hours = Array.from({ length: 24 }, (_, h) => { const r = hourRows.find((x) => x.hour === h); return { hour: h, label: `${h}时`, count: r?.c || 0, correct: r?.ok || 0, accuracy: r?.c ? Math.round((r.ok / r.c) * 100) : 0 }; });
  const eligible = hours.filter((h) => h.count >= 2).sort((a, b) => b.correct - a.correct || b.count - a.count);
  const best = eligible[0] || [...hours].sort((a, b) => b.count - a.count)[0];
  const bestHour = best && best.count > 0 ? `${best.hour}:00–${best.hour + 1}:00` : null;
  const avgMsRow = db.prepare(`SELECT AVG(duration_ms) a, COUNT(*) c FROM activity WHERE user_id=? AND kind='recite' AND duration_ms>0`).get(uid);
  return {
    summary: {
      tracked: rc.tracked, mastered: rc.mastered, learning: rc.learning, review: rc.review, dueNow: rc.due, lapses: tracked.filter((r) => (r.lapses || 0) > 0).length,
      avgStability: round(avgStability, 1), avgDifficulty: round(avgDifficulty, 1), avgRetention: round(rc.avgRetention, 3),
      bestHour, avgResponseMs: avgMsRow?.c ? Math.round(avgMsRow.a) : 0, totalReviews: tracked.reduce((a, r) => a + (r.reps || 0), 0),
    },
    curves, forecast: forecastDue(uid, 7), hours, items: trackedView.slice(0, 80),
    algorithm: {
      name: 'FSRS 风格间隔模型（本地实现）', retention: '90%', decay: '-0.5', factor: '19/81',
      formula: 'R(t) = (1 + 19/81 · t/S)^(-0.5)',
      description: '每一条名句、实词、成语都记录难度 D、稳定性 S 与可提取性 R。当 R 接近 90% 时安排复习；回忆成功则 S 增长，遗忘则 S 回落、D 上升。相比传统艾宾浩斯指数曲线，幂律曲线在后期下降更慢，更接近真实记忆表现。',
    },
  };
}

/* ============================== 百日作战 ============================== */
export function getCampaign(uid) {
  const stats = getStats(uid); const prefs = getUserPrefs(uid); const daily = getDaily(uid);
  const daysLeft = daysLeftOf(prefs.exam_date);
  const stageIdx = daysLeft > 60 ? 1 : daysLeft > 25 ? 2 : 3;
  const totalNew = db.prepare('SELECT COALESCE(SUM(rec_new),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const practiceQ = db.prepare('SELECT COALESCE(SUM(total),0) s FROM daily WHERE user_id=?').get(uid).s || 0;
  const phases = [
    { id: 'foundation', name: '习惯养成营', en: 'HABIT', range: '第 1–30 天', desc: '先用图景背记卡建立「每天 20 分钟」的节律——初中生最怕一上来就猛冲，习惯比进度重要。',
      metrics: [ { label: '掌握条目', value: stats.recite.mastered, target: 8, unit: '条' }, { label: '累计新背', value: totalNew, target: 30, unit: '条' }, { label: '精读文章', value: stats.totals.readingAttempts, target: 2, unit: '篇' } ],
      boss: '连续 7 天完成「复习 + 新背」，默写 10 句一字不差', badge: '习惯通关', unlocked: stats.recite.mastered >= 6 || stats.totals.readingAttempts >= 1 },
    { id: 'breakthrough', name: '能力突破营', en: 'SKILL', range: '第 31–70 天', desc: '用精读 + 题型攻略 + 每日一练，把积累变成「读得懂、答得准、写得出」。',
      metrics: [ { label: '掌握条目', value: stats.recite.mastered, target: 20, unit: '条' }, { label: '精读文章', value: stats.totals.readingAttempts, target: 4, unit: '篇' }, { label: '练题总量', value: practiceQ, target: 30, unit: '题' } ],
      boss: '完成「记叙文 / 说明文」专项，正确率 ≥ 70%', badge: '能力突破', unlocked: stats.totals.readingAttempts >= 3 && stats.totals.practiceAttempts >= 2 },
    { id: 'sprint', name: '中考冲刺营', en: 'SPRINT', range: '第 71–100 天', desc: '作文升格 + 错题回炉 + 限时套练，把「会」变成「考场上做对」。',
      metrics: [ { label: '掌握条目', value: stats.recite.mastered, target: 32, unit: '条' }, { label: '平均保持率', value: Math.round(stats.recite.avgRetention * 100), target: 90, unit: '%' }, { label: '范文拆解', value: stats.totals.essayAttempts, target: 1, unit: '篇' } ],
      boss: '完成一次限时套练，并在错题本上写下 3 条「下次怎么防」', badge: '冲刺通关', unlocked: stats.totals.practiceAttempts >= 4 && stats.recite.avgRetention >= 0.85 },
  ].map((p) => ({
    ...p, metrics: p.metrics.map((m) => ({ ...m, progress: Math.min(1, m.target ? m.value / m.target : 0) })),
    progress: Math.round(100 * p.metrics.reduce((a, m) => a + Math.min(1, m.target ? m.value / m.target : 0), 0) / p.metrics.length),
    active: p.id === (stageIdx === 1 ? 'foundation' : stageIdx === 2 ? 'breakthrough' : 'sprint'),
  }));
  const totalProgress = Math.round(phases.reduce((a, p) => a + p.progress, 0) / phases.length);
  return { day: Math.max(1, 100 - daysLeft), daysLeft, phase: stageIdx, phases, totalProgress, activeToday: daily.xp > 0, stage: stats.stage, stats: { mastered: stats.recite.mastered, estimated: stats.estimated, scoreLabel: stats.scoreLabel } };
}

/* ============================== 专注自习室（番茄钟 + 陪学宠物） ============================== */
const PET_STAGES = [
  { at: 0, title: '幼崽', name: '小墨（幼崽）', caption: '刚认识你，有点害羞' },
  { at: 60, title: '少年', name: '小墨（少年）', caption: '开始每天等你了' },
  { at: 180, title: '书童', name: '小墨（书童）', caption: '会帮你把书翻开' },
  { at: 420, title: '学长', name: '小墨（学长）', caption: '说你已经是能自己安排的人了' },
];
export function getFocusState(uid) {
  const row = db.prepare('SELECT * FROM pet WHERE user_id=?').get(uid);
  const xp = row?.xp || 0;
  let stageIndex = 0;
  for (let i = 0; i < PET_STAGES.length; i += 1) if (xp >= PET_STAGES[i].at) stageIndex = i;
  const stageInfo = PET_STAGES[stageIndex];
  const next = PET_STAGES.find((s) => s.at > xp) || null;
  const today = todayStr();
  // created_at 存的是 UTC ISO 时间，按本地日期（Asia/Shanghai）统计，避免凌晨 0–8 点记到昨天
  const todayRow = db.prepare("SELECT COALESCE(SUM(minutes),0) m, COUNT(*) c FROM focus_sessions WHERE user_id=? AND date(created_at,'localtime')=?").get(uid, today);
  const week = db.prepare("SELECT COALESCE(SUM(minutes),0) m, COUNT(*) c FROM focus_sessions WHERE user_id=? AND date(created_at,'localtime')>=?").get(uid, shiftDate(today, -6));
  return {
    pet: {
      name: row?.name || '小墨', xp, stage: stageInfo.name, stageIndex, stageTitle: stageInfo.title, stageCount: PET_STAGES.length,
      stages: PET_STAGES.map((s, i) => ({ index: i, at: s.at, title: s.title, name: s.name })),
      caption: stageInfo.caption,
      nextAt: next?.at ?? null, nextName: next?.name ?? '', nextTitle: next?.title ?? '', toNext: next ? next.at - xp : 0,
      totalSessions: row?.total_sessions || 0, totalMinutes: row?.total_minutes || 0, lastFocusDate: row?.last_focus_date || '',
    },
    todayMinutes: todayRow.m || 0, todaySessions: todayRow.c || 0,
    weekMinutes: week.m || 0, weekSessions: week.c || 0,
    suggest: (Number(getUserPrefs(uid).daily_minutes) || 30) >= 30 ? 25 : 15,
  };
}
export function recordFocus(uid, { minutes = 25, mode = 'focus', ref = '' } = {}) {
  const m = clamp(Math.round(Number(minutes) || 25), 1, 120);
  const nowIso = new Date().toISOString();
  db.prepare('INSERT INTO focus_sessions(user_id,minutes,mode,ref,created_at) VALUES(?,?,?,?,?)').run(uid, m, String(mode).slice(0, 20), String(ref).slice(0, 40), nowIso);
  const gained = Math.max(2, Math.round(m / 5) + 2);
  const row = db.prepare('SELECT * FROM pet WHERE user_id=?').get(uid);
  if (!row) db.prepare('INSERT INTO pet(user_id,name,xp,total_sessions,total_minutes,last_focus_date,updated_at) VALUES(?,?,?,?,?,?,?)').run(uid, '小墨', gained, 1, m, todayStr(), nowIso);
  else db.prepare('UPDATE pet SET xp=xp+?, total_sessions=total_sessions+1, total_minutes=total_minutes+?, last_focus_date=?, updated_at=? WHERE user_id=?').run(gained, m, todayStr(), nowIso, uid);
  bumpDaily(uid, { xp: Math.min(20, Math.round(m / 2)), minutes: m });
  logActivity(uid, { kind: 'focus', ref: String(mode).slice(0, 20), correct: true, durationMs: m * 60000 });
  return { ok: true, minutes: m, petXp: gained, focus: getFocusState(uid) };
}

/* ============================== 飞花令 ============================== */
const FEIHUA_CHARS = ['月', '花', '风', '雨', '山', '水', '云', '春', '秋', '江', '天', '人', '日', '夜', '酒', '雪', '心', '白', '千', '万', '无'];
function normPoem(s) { return String(s || '').replace(/[\s\u3000，。；：、！？,.;:!?"'“”‘’（）()《》〈〉—\-…]/g, ''); }
export function getFeihuaPool(uid, char = '月') {
  const all = [];
  for (const f of FEIHUA) if (f?.text) all.push({ text: f.text, source: f.source || '古诗名句' });
  for (const it of RECITE) if (it.kind === 'mingju' && it.front) all.push({ text: it.front, source: it.source || '' });
  const seen = new Set(); const uniq = [];
  for (const l of all) { const k = normPoem(l.text); if (!k || seen.has(k)) continue; seen.add(k); uniq.push({ ...l, id: `fh-${uniq.length + 1}` }); }
  const chars = FEIHUA_CHARS.map((c) => ({ c, n: uniq.filter((l) => l.text.includes(c)).length })).filter((x) => x.n >= 3).map((x) => x.c);
  const ch = chars.includes(char) ? char : (chars[0] || '月');
  const lines = uniq.filter((l) => l.text.includes(ch));
  const stats = db.prepare('SELECT COUNT(*) c, COALESCE(MAX(score),0) best, COALESCE(SUM(lines),0) total FROM feihua_sessions WHERE user_id=?').get(uid);
  return { char: ch, chars, lines, best: stats.best || 0, totalLines: stats.total || 0, sessions: stats.c || 0 };
}
export function recordFeihua(uid, { char = '月', score = 0, lines = 0, durationMs = 0 } = {}) {
  const s = Math.max(0, Math.round(Number(score) || 0)); const l = Math.max(0, Math.round(Number(lines) || 0));
  db.prepare('INSERT INTO feihua_sessions(user_id,char,score,lines,duration_ms,created_at) VALUES(?,?,?,?,?,?)').run(uid, String(char).slice(0, 2), s, l, Math.max(0, Math.round(Number(durationMs) || 0)), new Date().toISOString());
  const xp = Math.min(25, l * 3 + Math.min(10, Math.round(s / 2)));
  if (xp > 0) { bumpDaily(uid, { xp }); logActivity(uid, { kind: 'feihua', ref: String(char).slice(0, 2), correct: true }); }
  return { ok: true, xpEarned: xp };
}

/* ============================== 导出 ============================== */
export function exportUserData(uid) {
  const user = db.prepare('SELECT id, username, display_name, created_at FROM users WHERE id=?').get(uid);
  return {
    exportedAt: new Date().toISOString(), app: 'zhongkao-100-chinese', version: 1,
    user: { username: user?.username, displayName: user?.display_name },
    prefs: getUserPrefs(uid),
    daily: db.prepare('SELECT * FROM daily WHERE user_id=? ORDER BY date').all(uid),
    itemMemory: getMemoryRows(uid),
    readingAttempts: db.prepare('SELECT * FROM reading_attempts WHERE user_id=? ORDER BY id').all(uid),
    practiceAttempts: db.prepare('SELECT * FROM practice_attempts WHERE user_id=? ORDER BY id').all(uid),
    essayAttempts: db.prepare('SELECT * FROM essay_attempts WHERE user_id=? ORDER BY id').all(uid),
    planTasks: db.prepare('SELECT * FROM plan_tasks WHERE user_id=? ORDER BY date, priority').all(uid),
    feihuaSessions: db.prepare('SELECT * FROM feihua_sessions WHERE user_id=? ORDER BY id').all(uid),
  };
}
