import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, CheckCircle2, Circle, PlayCircle, Star, BookOpen, Compass, Library, ArrowRight, ScrollText, Sparkles, MapPin, Lock } from 'lucide-react';
import { apiGet, refreshShell } from '../api';
import { Loading, PageHead, Ring, Bar, Badge } from '../components/ui';

const KIND_LABEL: Record<string, string> = { mingju: '名句默写', shici: '文言实词', xuci: '文言虚词', wenxue: '文学常识', changshi: '文化常识', mingzhu: '名著阅读', chengyu: '成语', ziyin: '字音字形', yuyong: '语病标点', sucai: '作文素材' };
const STATUS_META: Record<string, { label: string; tone: any }> = {
  passed: { label: '已通关', tone: 'green' }, learning: { label: '进行中', tone: 'amber' }, todo: { label: '未开始', tone: 'violet' }, excluded: { label: '非本学段', tone: 'violet' },
};

export default function SyllabusPage() {
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [err, setErr] = useState('');
  const [showAllPoems, setShowAllPoems] = useState(false);
  useEffect(() => { apiGet('/api/syllabus').then(setData).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="card">加载失败：{err}</div>;
  if (!data) return <div className="card"><Loading text="正在按知识点与学段计算知识点掌握度…" /></div>;

  const { stage, modules, summary, poems, howTo } = data;
  const poemDetails = poems.details || [];
  const unmastered = poemDetails.filter((p: any) => !p.mastered);
  const shownPoems = showAllPoems ? poemDetails : unmastered.slice(0, 14);
  const groups: string[] = ['文', '诗'];

  return (
    <div>
      <PageHead
        title="知识点地图"
        sub={`按统编版初中语文教材与你所在学段（${stage.label}）的试卷结构，把知识点拆成 34 个可通关的知识点：每个知识点都有一句人话解读、考频、掌握度与直达练习。掌握度全部来自你的真实学习记录。`}
        actions={<button className="btn btn-primary btn-sm" onClick={() => nav('/study?mode=mixed')}><Sparkles size={15} /> 开始今日学习</button>}
      />

      <div className="rp-hero">
        <Ring value={summary.mastery / 100} size={142} stroke={11} color="#e2b45a" track="rgba(255,255,255,.14)">
          <div>
            <div className="ring-num" style={{ fontSize: 34 }}>{summary.mastery}<small style={{ fontSize: 14 }}>%</small></div>
            <div className="ring-cap">知识点掌握度</div>
          </div>
        </Ring>
        <div className="rp-hero-main">
          <div className="rp-hero-title">{stage.label} · 知识点通关 {summary.passed} / {summary.totalActive}</div>
          <div className="rp-hero-sub">本学段结构：{stage.structureText}。通关线：知识点掌握度 ≥ 80%。</div>
          <div className="rp-pills">
            <span className="rp-pill"><CheckCircle2 size={13} /> 已通关 {summary.passed}</span>
            <span className="rp-pill"><PlayCircle size={13} /> 进行中 {summary.learning}</span>
            <span className="rp-pill"><Circle size={13} /> 未开始 {summary.todo}</span>
            <span className="rp-pill"><ScrollText size={13} /> 统编必背篇目：已掌握 {poems.mastered}/110</span>
            <span className="rp-pill"><MapPin size={13} /> {stage.reciteNote}</span>
          </div>
          <div className="hero-cta" style={{ marginTop: 12 }}>
            <button className="btn btn-light btn-sm" onClick={() => nav('/recite?scope=poems')}><Library size={14} /> 去背必背篇目</button>
            <button className="btn btn-outline-light btn-sm" onClick={() => nav('/practice/set-daily')}><Target size={14} /> 学段组合练题</button>
            <button className="btn btn-outline-light btn-sm" onClick={() => nav('/playbook')}><Compass size={14} /> 题型攻略</button>
          </div>
        </div>
      </div>

      <div className="sy-grid mt-4">
        <div className="card">
          <div className="row between wrap">
            <div>
              <div className="card-title"><ScrollText size={17} /> 统编必背篇目覆盖与掌握</div>
              <div className="card-sub">题库覆盖 {poems.covered}/必背篇目（文言文 32 + 诗词曲 40）；已掌握 {poems.mastered} 篇、已开始 {poems.started} 篇</div>
            </div>
            <button className="btn btn-ghost btn-sm" onClick={() => nav('/recite?scope=poems')}>去背全部必背篇目 <ArrowRight size={13} /></button>
          </div>
          <div className="sy-poem-groups">
            {groups.map((g) => {
              const d = poems.byGroup?.[g] || { total: 0, covered: 0, started: 0, mastered: 0 };
              return (
                <div key={g} className="sy-poem-group">
                  <div className="row between"><span className="strong">{g === '文' ? '文言文 32 篇' : '诗词曲 40 首'}</span><span className="small muted">掌握 {d.mastered}/{d.total} · 覆盖 {d.covered}/{d.total}</span></div>
                  <div className="mt-1"><Bar value={d.total ? d.mastered / d.total : 0} height={7} color={g === '文' ? 'var(--violet)' : 'var(--coral)'} /></div>
                </div>
              );
            })}
          </div>
          <div className="sy-poem-chips">
            {shownPoems.map((p: any) => (
              <span key={p.name} className={`sy-poem-chip ${p.mastered ? 'on' : ''} ${p.started ? 'doing' : ''}`} title={`${p.author} · ${p.stage}`}>
                {p.mastered ? <CheckCircle2 size={11} /> : <Circle size={11} />}{p.name}
              </span>
            ))}
            {unmastered.length === 0 && <span className="small muted">必背篇目已全部掌握，太强了！</span>}
          </div>
          {unmastered.length > 14 && (
            <button className="btn btn-ghost btn-sm mt-2" onClick={() => setShowAllPoems((v) => !v)}>{showAllPoems ? '收起' : `展开全部 ${unmastered.length} 篇未掌握篇目`}</button>
          )}
          <div className="small muted mt-2">共 必背篇目：七上 / 七下 / 八上 / 八下 / 九上 / 九下；点击下方「去背必背篇目」可按篇目筛选背记卡。</div>
        </div>

        <div className="grid" style={{ gap: 14 }}>
          <div className="card">
            <div className="card-title"><Sparkles size={17} /> 下一步优先攻克</div>
            <div className="card-sub">按「考频高 + 掌握度低」排序，一次只盯 1–3 个知识点</div>
            <div className="sy-next">
              {(summary.nextPoints || []).map((p: any, i: number) => (
                <div key={p.id} className="sy-next-item">
                  <span className="sy-next-no">{i + 1}</span>
                  <div className="grow"><b>{p.name}</b><span>{p.plain}</span></div>
                  <span className="sy-next-score">{p.mastery}%</span>
                </div>
              ))}
              {(!summary.nextPoints || summary.nextPoints.length === 0) && <div className="small muted mt-2">本学段知识点全部通关，可以去做套卷或帮同学讲题了。</div>}
            </div>
          </div>
          <div className="card card-dark">
            <div className="card-title" style={{ color: '#fff8ec' }}><Target size={16} color="#e2b45a" /> 怎么用这张地图</div>
            <div className="sy-howto">
              {(howTo || []).map((t: string, i: number) => <div key={i}><span>{i + 1}</span><p>{t}</p></div>)}
            </div>
          </div>
        </div>
      </div>

      {modules.map((m: any) => (
        <div key={m.id} className="card mt-4 sy-module">
          <div className="row between wrap sy-module-head">
            <div>
              <div className="card-title"><Target size={17} /> {m.name} <span className="sy-en">{m.en}</span></div>
              <div className="card-sub">{m.desc}</div>
            </div>
            <div className="sy-module-score">
              <span className="small muted">通关 {m.passed}/{m.activeTotal}</span>
              <div style={{ width: 120 }}><Bar value={m.mastery / 100} height={7} color={m.mastery >= 80 ? 'var(--green)' : 'var(--coral)'} /></div>
              <b>{m.mastery}%</b>
            </div>
          </div>
          <div className="sy-points">
            {m.points.map((p: any) => (
              <div key={p.id} className={`sy-point ${p.status} ${p.active ? '' : 'off'}`}>
                <div className="sy-point-top">
                  <b className="sy-point-name">{p.name}</b>
                  <span className="sy-freq" title={`中考考频 ${p.frequency}/5`}>{Array.from({ length: 5 }, (_, i) => <Star key={i} size={9} fill={i < p.frequency ? '#c8902b' : 'none'} stroke="#c8902b" strokeWidth={1.4} />)}</span>
                  {p.active ? <Badge tone={STATUS_META[p.status]?.tone || 'violet'}>{STATUS_META[p.status]?.label || p.status}</Badge> : <Badge tone="violet"><Lock size={10} /> 非本学段</Badge>}
                </div>
                <div className="sy-point-plain">{p.plain}</div>
                <div className="sy-point-bar"><Bar value={p.mastery / 100} height={6} color={p.mastery >= 80 ? 'var(--green)' : p.mastery > 0 ? 'var(--coral)' : '#e6dcc7'} /><span>{p.mastery}%</span></div>
                <div className="sy-point-evidence">{p.evidence}</div>
                {p.active && (
                  <div className="sy-point-links">
                    {(p.playbooks || []).slice(0, 1).map((pid: string) => <button key={pid} className="sy-link" onClick={() => nav(`/playbook/${pid}`)}><Compass size={12} /> 攻略</button>)}
                    {(p.sets || []).slice(0, 1).map((sid: string) => <button key={sid} className="sy-link" onClick={() => nav(`/practice/${sid}`)}><Target size={12} /> 去练</button>)}
                    {(p.reciteKinds || []).slice(0, 1).map((k: string) => <button key={k} className="sy-link" onClick={() => nav(`/recite?kind=${k}`)}><Library size={12} /> 去背{KIND_LABEL[k] || ''}</button>)}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
