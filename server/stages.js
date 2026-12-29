// 学段元数据（服务端）：小初衔接 / 初一 / 初二 / 初三
// 设计依据：初中三年是「习惯—方法—能力—应试」逐级搭建的过程，不同学段的认知负荷、
// 注意力时长、心理需求差异极大，因此把高考版的「考区卷型」改造成「学段」，
// 由学段决定：每日一练组卷结构、六维能力权重、推荐内容难度、默认学习时长与心理提示。
export const STAGES = ['chu', 'g1', 'g2', 'g3'];

export const STAGE_META = {
  chu: {
    label: '小初衔接', full: '小初衔接（六年级暑假 — 初一入学）', order: 1, grade: '六年级 → 初一',
    structureText: '基础积累 30 + 记叙文阅读 30 + 古诗文 20 + 写作 40（按能力结构，不套中考卷型）',
    reciteNote: '以小学已学古诗 + 初一上古诗文为主，重在「读准、写对、敢开口」',
    examTip: '这个阶段不比分数，比的是开学后能不能跟上节奏',
    minutes: 20,
    cognitive: '仍以具体形象思维为主，长时间抽象讲解容易走神；一次专注 10–15 分钟已是上限。',
    mind: '刚换环境，最怕「我是不是跟不上」。多用小步成功和可视化进步，别用排名刺激。',
    focuses: ['朗读与复述：出声读、读出节奏', '字词与拼音：把小学易错字清一遍', '古诗启蒙：先懂画面，再背原文', '记叙文入门：一件事说清楚（时间、地点、人物、起因、经过、结果）'],
    weights: { accum: 0.30, reading: 0.22, wenyan: 0.10, shige: 0.08, yuyong: 0.12, writing: 0.18 },
    buckets: [['pb-ziyin', 2], ['pb-jishi', 1], ['pb-moju', 1], ['pb-gushi', 1], ['pb-xiaochu', 1]],
  },
  g1: {
    label: '初一', full: '初一（七年级）', order: 2, grade: '七年级',
    structureText: '积累与运用 20 + 现代文阅读 30 + 古诗文 25 + 名著与综合 5 + 写作 40（120 分参考）',
    reciteNote: '统编七上、七下必背古诗文 + 名著《朝花夕拾》《西游记》',
    examTip: '初一拉分在「字词 + 文言入门 + 作文不跑题」，别急着刷难题',
    minutes: 25,
    cognitive: '开始出现抽象概括，但仍需具体例子支撑；注意力 20 分钟左右，需要任务切块。',
    mind: '自我意识觉醒，很在意同伴与老师评价。用「和自己比」的进步曲线，代替横向比较。',
    focuses: ['记叙文阅读：概括事件、人物形象、句子赏析', '文言文起步：《论语》十二章、《世说新语》', '字词积累：形近字、多音字、成语误用', '写作：记事写人要有一个打动人的细节'],
    weights: { accum: 0.26, reading: 0.24, wenyan: 0.14, shige: 0.08, yuyong: 0.10, writing: 0.18 },
    buckets: [['pb-jishi', 1], ['pb-wenyan', 1], ['pb-moju', 1], ['pb-ziyin', 1], ['pb-mingzhu', 1], ['pb-g1', 1]],
  },
  g2: {
    label: '初二', full: '初二（八年级）', order: 3, grade: '八年级',
    structureText: '积累与运用 20 + 现代文阅读 32 + 古诗文 24 + 名著与综合 8 + 写作 36（120 分参考）',
    reciteNote: '统编八上、八下必背古诗文 + 名著《红星照耀中国》《昆虫记》《傅雷家书》',
    examTip: '初二分水岭：说明文与文言实词是提分最快的两块',
    minutes: 30,
    cognitive: '形式运算思维发展，能理解说明顺序、论证结构；但容易「读得快、想得浅」。',
    mind: '两极分化开始显现，容易出现「怎么努力也没用」的习得性无助。要给出归因训练：把失败归到方法，不归到能力。',
    focuses: ['说明文阅读：说明对象、说明方法、说明顺序、语言准确性', '文言文进阶：实词一词多义、句子翻译', '古诗鉴赏入门：意象、画面、情感', '写作：从「写清楚」到「写生动」（描写与抒情）'],
    weights: { accum: 0.22, reading: 0.26, wenyan: 0.16, shige: 0.10, yuyong: 0.10, writing: 0.16 },
    buckets: [['pb-jishi', 1], ['pb-shuoming', 1], ['pb-wenyan', 1], ['pb-gushi', 1], ['pb-mingzhu', 1], ['pb-g2', 1]],
  },
  g3: {
    label: '初三', full: '初三（九年级 · 中考冲刺）', order: 4, grade: '九年级',
    structureText: '积累与运用 22 + 现代文阅读 26 + 古诗文阅读 20 + 名著与综合 12 + 写作 40（120 分参考，各地 120/150 分制略有差异）',
    reciteNote: '统编九上、九下 + 七至八年级回炉；中考默写按本地考试院公布篇目为准',
    examTip: '初三不是学新东西，是把会的变成「稳定拿分」',
    minutes: 40,
    cognitive: '能进行抽象思辨，但考试压力下易「会做却做不对」；需限时训练与错题回炉。',
    mind: '中考焦虑集中期。要区分「可控」与「不可控」，把注意力放回今天能完成的三件事上。',
    focuses: ['议论文阅读：论点、论据、论证方法', '中考全卷节奏：限时套练与时间分配', '作文升格：从三类文到一类文的三个动作', '错题回炉：同一类错不犯第二次'],
    weights: { accum: 0.20, reading: 0.26, wenyan: 0.16, shige: 0.10, yuyong: 0.10, writing: 0.18 },
    buckets: [['pb-ziyin', 1], ['pb-bingju', 1], ['pb-wenyan', 1], ['pb-jishi', 1], ['pb-gushi', 1], ['pb-moju', 1]],
  },
};

/** 学段专属题组（其他学段账号不可见，避免「超前刷题」造成挫败） */
export const EXCLUSIVE_SETS = {
  chu: ['pb-xiaochu'],
  g1: ['pb-g1'],
  g2: ['pb-g2'],
  g3: ['pb-g3'],
};

export function normalizeStage(s) { return STAGES.includes(s) ? s : 'g3'; }
export function stageMeta(s) { return STAGE_META[normalizeStage(s)]; }
export function stageLabel(s) { return stageMeta(s).label; }
export function stageWeights(s) { return stageMeta(s).weights; }
export function stageRank(s) { return stageMeta(s).order; }

/** 某学段可用的全部题组：通用题组 + 本学段专属题组 */
export function allowedSetIds(stage, allSetIds = []) {
  const st = normalizeStage(stage);
  const exclusive = new Set(Object.values(EXCLUSIVE_SETS).flat());
  return allSetIds.filter((id) => !exclusive.has(id) || EXCLUSIVE_SETS[st].includes(id));
}
export function setAllowedForStage(setId, stage) {
  const st = normalizeStage(stage);
  const exclusive = Object.values(EXCLUSIVE_SETS).flat();
  if (!exclusive.includes(setId)) return true;
  return EXCLUSIVE_SETS[st].includes(setId);
}
export function setOwnerStage(setId) {
  for (const [st, list] of Object.entries(EXCLUSIVE_SETS)) if (list.includes(setId)) return st;
  return '';
}
