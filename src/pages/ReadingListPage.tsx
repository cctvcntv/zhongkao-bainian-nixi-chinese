import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Clock3, ListChecks, ArrowRight, Sparkles, Eye, PenLine, MessageSquareQuote } from 'lucide-react';
import { apiGet } from '../api';
import { Loading, PageHead, Badge } from '../components/ui';

const CATS = ['全部', '古诗', '文言', '散文', '时评', '审美'];
const METHODS = [
  { icon: Eye, title: '先看导读', desc: '知道为什么读、带着什么问题读' },
  { icon: BookOpen, title: '通读原文', desc: '不查注释先读一遍，标记卡住的地方' },
  { icon: MessageSquareQuote, title: '读赏析', desc: '看特级教师如何拆手法、语言与情思' },
  { icon: ListChecks, title: '做检测', desc: '3 道选择题 + 思考题，检验是否真读懂' },
];

function Cover({ r, big = false }: { r: any; big?: boolean }) {
  const pal = r.palette || ['#0d1326', '#c53d2f', '#e2b45a'];
  return (
    <div className={`reading-cover ${big ? 'big' : ''}`} style={{ background: `linear-gradient(150deg, ${pal[0]}, #05080f)` }}>
      <div className="rc-orb" style={{ background: `radial-gradient(circle at 35% 35%, ${pal[1]}, transparent 70%)` }} />
      <div className="rc-ring" style={{ borderColor: pal[2] }} />
      <div className="rc-line" style={{ background: pal[1] }} />
      <div className="rc-glyph" style={{ color: pal[2] }}>{String(r.title || '文').slice(0, 1)}</div>
    </div>
  );
}

export default function ReadingListPage() {
  const nav = useNavigate();
  const [data, setData] = useState<any>(null);
  const [cat, setCat] = useState('全部');
  const [err, setErr] = useState('');
  useEffect(() => { apiGet('/api/readings').then(setData).catch((e) => setErr(e.message)); }, []);

  if (err) return <div className="card">加载失败：{err}</div>;
  if (!data) return <div className="card"><Loading text="正在整理今日书单…" /></div>;
  const list = (data.readings || []).filter((r: any) => cat === '全部' || r.category === cat);
  const unread = list.find((r: any) => r.attempts === 0) || list[0];

  return (
    <div>
      <PageHead title="每日精读" sub="精心选择：古诗、文言、现代散文、原创时评与文学审美随笔。每篇配导读、背景、注释、译文、名师赏析与检测题——读懂一篇，胜过泛读十篇。" />

      <div className="reading-method">
        {METHODS.map((m, i) => (
          <div key={m.title} className="reading-method-item">
            <div className="rm-icon"><m.icon size={17} /></div>
            <div><div className="rm-title"><span>0{i + 1}</span>{m.title}</div><div className="rm-desc">{m.desc}</div></div>
          </div>
        ))}
      </div>

      {unread && (
        <div className="reading-rec mt-4" style={{ cursor: 'pointer' }} onClick={() => nav(`/reading/${unread.id}`)}>
          <div className="reading-rec-cover"><Cover r={unread} big /></div>
          <div className="reading-rec-body">
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              <Badge tone="coral">今日推荐</Badge>
              <Badge tone="violet">{unread.category}</Badge>
              {(unread.tags || []).slice(0, 2).map((t: string) => <span key={t} className="chip">{t}</span>)}
            </div>
            <div className="reading-rec-title">{unread.title}</div>
            <div className="reading-rec-zh">{unread.author} · {unread.subtitle}</div>
            <div className="reading-rec-lead">{unread.lead}</div>
            <div className="reading-rec-meta">
              <span><Clock3 size={13} /> 约 {unread.minutes} 分钟</span>
              <span><ListChecks size={13} /> {unread.quizCount} 道检测题</span>
              {unread.best !== null && <span>最好成绩 {unread.best}%</span>}
            </div>
            <div className="row mt-3" style={{ gap: 8, flexWrap: 'wrap' }}>
              <button className="btn btn-light btn-sm" onClick={(e) => { e.stopPropagation(); nav(`/reading/${unread.id}`); }}>开始精读 <ArrowRight size={14} /></button>
              {unread.attempts > 0 && <span className="tiny" style={{ color: 'rgba(248,244,236,.6)', alignSelf: 'center' }}>已读 {unread.attempts} 次</span>}
            </div>
          </div>
        </div>
      )}

      <div className="row between wrap mt-4" style={{ gap: 10 }}>
        <div className="chip-row">
          {CATS.map((c) => (
            <button key={c} className={`chip chip-btn ${cat === c ? 'chip-active' : ''}`} onClick={() => setCat(c)}>{c}</button>
          ))}
        </div>
        <span className="small muted"><Sparkles size={13} style={{ verticalAlign: -2 }} /> 共 {data.total} 篇 · 已读 {data.readings.filter((r: any) => r.attempts > 0).length} 篇</span>
      </div>

      <div className="reading-grid mt-3">
        {list.map((r: any) => (
          <button key={r.id} className="reading-card" onClick={() => nav(`/reading/${r.id}`)}>
            <div className="reading-card-cover"><Cover r={r} /></div>
            <div className="reading-card-body">
              <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                <Badge tone="violet">{r.category}</Badge>
                {(r.tags || []).slice(0, 1).map((t: string) => <Badge key={t}>{t}</Badge>)}
                {r.attempts === 0 ? <Badge tone="amber">未读</Badge> : <Badge tone="green">已读 {r.best}%</Badge>}
              </div>
              <div className="reading-card-title">{r.title}</div>
              <div className="reading-card-zh">{r.author} · {r.subtitle}</div>
              <div className="reading-card-sub">{r.lead}</div>
              <div className="reading-card-meta">
                <span><Clock3 size={12} /> {r.minutes} 分钟</span>
                <span><ListChecks size={12} /> {r.quizCount} 题</span>
                {r.attempts > 0 && <span><PenLine size={12} /> 已读 {r.attempts} 次</span>}
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
