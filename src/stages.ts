// 学段元数据（前端）：注册/设置展示、能力结构、学习时长与心理提示
// 高考版按“考区卷型”区分；初中三年跨度大，改按“学段”区分，更贴近真实学习节律。
export type StageId = 'chu' | 'g1' | 'g2' | 'g3';

export interface StructureRow { name: string; score: string; note?: string }
export interface StageInfo {
  id: StageId;
  label: string;
  full: string;
  grade: string;
  minutes: number;
  registerSub: string;
  structure: StructureRow[];
  structureShort: string;
  features: string[];
  examTip: string;
  reciteNote: string;
  writingNote: string;
  cognitive: string;
  mind: string;
  focuses: string[];
  weights: Record<'accum' | 'reading' | 'wenyan' | 'shige' | 'yuyong' | 'writing', number>;
}

export const STAGE_LIST: StageInfo[] = [
  {
    id: 'chu', label: '小初衔接', full: '小初衔接（六年级暑假 — 初一入学）', grade: '六年级 → 初一', minutes: 20,
    registerSub: '基础 30 · 记叙文 30 · 古诗文 20 · 写作 40（按能力结构）',
    structure: [
      { name: '基础积累', score: '30%', note: '字词拼音、朗读、古诗启蒙' },
      { name: '记叙文阅读', score: '30%', note: '一件事说清楚：时间、地点、人物、起因、经过、结果' },
      { name: '古诗文', score: '20%', note: '读准、写对，先建立画面感' },
      { name: '写作', score: '40%', note: '片段写作与三句话日记，先敢写' },
    ],
    structureShort: '基础 30 + 记叙文 30 + 古诗文 20 + 写作 40',
    features: ['不套中考卷型，按能力结构安排', '每天 20 分钟，分两段完成', '重点在习惯与语感，不在难题'],
    examTip: '这个阶段不比分数，比开学后能不能跟上节奏',
    reciteNote: '小学已学古诗 + 七上必背古诗文，重在读准、写对',
    writingNote: '先写 150 字片段：一个动作、一句话、一个画面',
    cognitive: '仍以具体形象思维为主，一次专注 10–15 分钟已是上限，需要任务切块。',
    mind: '刚换环境，最怕“我是不是跟不上”。多用小步成功和可视化进步，别用排名刺激。',
    focuses: ['朗读与复述：出声读、读出节奏', '字词与拼音：把小学易错字清一遍', '古诗启蒙：先懂画面，再背原文', '记叙文入门：一件事说清楚'],
    weights: { accum: 0.30, reading: 0.22, wenyan: 0.10, shige: 0.08, yuyong: 0.12, writing: 0.18 },
  },
  {
    id: 'g1', label: '初一', full: '初一（七年级）', grade: '七年级', minutes: 25,
    registerSub: '积累 20 · 现代文 30 · 古诗文 25 · 名著综合 5 · 写作 40',
    structure: [
      { name: '积累与运用', score: '20 分', note: '字音字形、词语、病句标点、文学文化常识' },
      { name: '现代文阅读', score: '30 分', note: '以记叙文为主，概括、人物、赏析、标题' },
      { name: '古诗文阅读', score: '25 分', note: '文言文入门 + 古诗 + 默写' },
      { name: '名著与综合', score: '5 分', note: '《朝花夕拾》《西游记》' },
      { name: '写作', score: '40 分', note: '命题/半命题记叙文，600 字左右' },
    ],
    structureShort: '积累20 + 现代文30 + 古诗文25 + 名著5 + 写作40（120 分参考）',
    features: ['记叙文是绝对主力', '文言文刚起步，考课内为主', '作文要求“有一件具体的事”'],
    examTip: '初一拉分在“字词 + 文言入门 + 作文不跑题”，别急着刷难题',
    reciteNote: '统编七上、七下必背古诗文 + 名著《朝花夕拾》《西游记》',
    writingNote: '记事写人：一个打动人的细节，胜过三句抒情',
    cognitive: '开始出现抽象概括，但仍需具体例子支撑；注意力 20 分钟左右，需要任务切块。',
    mind: '自我意识觉醒，很在意同伴与老师评价。用“和自己比”的进步曲线，代替横向比较。',
    focuses: ['记叙文阅读：概括事件、人物形象、句子赏析', '文言文起步：《论语》十二章、《世说新语》', '字词积累：形近字、多音字、成语误用', '写作：记事写人要有一个打动人的细节'],
    weights: { accum: 0.26, reading: 0.24, wenyan: 0.14, shige: 0.08, yuyong: 0.10, writing: 0.18 },
  },
  {
    id: 'g2', label: '初二', full: '初二（八年级）', grade: '八年级', minutes: 30,
    registerSub: '积累 20 · 现代文 32 · 古诗文 24 · 名著综合 8 · 写作 36',
    structure: [
      { name: '积累与运用', score: '20 分', note: '字词、病句标点、常识' },
      { name: '现代文阅读', score: '32 分', note: '记叙文 + 说明文/新闻' },
      { name: '古诗文阅读', score: '24 分', note: '文言文进阶、古诗鉴赏入门、默写' },
      { name: '名著与综合', score: '8 分', note: '《红星照耀中国》《昆虫记》《傅雷家书》' },
      { name: '写作', score: '36 分', note: '描写与抒情，书信体也有可能' },
    ],
    structureShort: '积累20 + 现代文32 + 古诗文24 + 名著8 + 写作36（120 分参考）',
    features: ['新增说明文，四问固定', '文言实词开始考一词多义', '作文从“写清楚”转向“写生动”'],
    examTip: '初二分水岭：说明文与文言实词是提分最快的两块',
    reciteNote: '统编八上、八下必背古诗文 + 名著《红星照耀中国》《昆虫记》《傅雷家书》',
    writingNote: '从“写清楚”到“写生动”：动作、环境、感官三处描写',
    cognitive: '形式运算思维发展，能理解说明顺序与论证结构；但容易“读得快、想得浅”。',
    mind: '两极分化开始显现，容易出现“怎么努力也没用”的无力感。要训练归因：把失败归到方法，不归到能力。',
    focuses: ['说明文阅读：对象、方法、顺序、语言准确性', '文言文进阶：实词一词多义、句子翻译', '古诗鉴赏入门：意象、画面、情感', '写作：描写与抒情'],
    weights: { accum: 0.22, reading: 0.26, wenyan: 0.16, shige: 0.10, yuyong: 0.10, writing: 0.16 },
  },
  {
    id: 'g3', label: '初三', full: '初三（九年级 · 中考冲刺）', grade: '九年级', minutes: 40,
    registerSub: '积累 22 · 现代文 26 · 古诗文 20 · 名著综合 12 · 写作 40',
    structure: [
      { name: '积累与运用', score: '22 分', note: '字词、病句标点、常识、综合性学习' },
      { name: '现代文阅读', score: '26 分', note: '记叙文 + 说明文/议论文' },
      { name: '古诗文阅读', score: '20 分', note: '文言文（课内外）、古诗鉴赏、默写' },
      { name: '名著与综合', score: '12 分', note: '十二部必读名著，重具体情节' },
      { name: '写作', score: '40 分', note: '命题/材料作文，600 字左右' },
    ],
    structureShort: '积累22 + 现代文26 + 古诗文20 + 名著12 + 写作40（120 分参考，各地 120/150 分制略有差异）',
    features: ['全卷限时，考时间分配', '议论文阅读进入视野', '作文要求稳定在二类上'],
    examTip: '初三不是学新东西，是把会的变成“稳定拿分”',
    reciteNote: '统编九上、九下 + 七至八年级回炉；中考默写按本地考试院公布篇目为准',
    writingNote: '40 分作文：切口小、细节真、结尾回扣标题，不喊口号',
    cognitive: '能进行抽象思辨，但考试压力下易“会做却做不对”；需限时训练与错题回炉。',
    mind: '中考焦虑集中期。要区分“可控”与“不可控”，把注意力放回今天能完成的三件事上。',
    focuses: ['议论文阅读：论点、论据、论证方法', '中考全卷节奏：限时套练与时间分配', '作文升格：从三类文到一类文的三个动作', '错题回炉：同一类错不犯第二次'],
    weights: { accum: 0.20, reading: 0.26, wenyan: 0.16, shige: 0.10, yuyong: 0.10, writing: 0.18 },
  },
];

export const STAGE_IDS: StageId[] = STAGE_LIST.map((s) => s.id);

export function stageInfo(id?: string): StageInfo {
  return STAGE_LIST.find((s) => s.id === id) || STAGE_LIST[3];
}

/** 学段标签（初中版不再区分省份，统一显示学段） */
export function stageLabel(id?: string): string {
  return stageInfo(id).label;
}
