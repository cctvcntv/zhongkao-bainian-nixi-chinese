import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flower2, Send, Lightbulb, RotateCcw, Trophy, BookOpen, ArrowRight } from 'lucide-react';
import { apiGet, apiPost, refreshShell } from '../api';
import { PageHead, Badge, useToast } from '../components/ui';

function norm(s: string) {
  return String(s || '').replace(/[\s\u3000，。；：、！？,.;:!?"'“”‘’（）()《》〈〉—\-…]/g, '');
}

export default function FeihuaPage() {
  const nav = useNavigate();
  const toast = useToast();
  const [char, setChar] = useState('月');
  const [pool, setPool] = useState<any>(null);
  const [input, setInput] = useState('');
  const [used, setUsed] = useState<string[]>([]);
  const [score, setScore] = useState(0);
  const [msg, setMsg] = useState<{ type: string; text: string } | null>(null);
  const [showBag, setShowBag] = useState(false);
  const [finished, setFinished] = useState(false);
  const startRef = useRef(Date.now());

  const load = useCallback((ch: string) => {
    apiGet(`/api/feihua/pool?char=${encodeURIComponent(ch)}`).then((d) => { setPool(d); setUsed([]); setScore(0); setMsg(null); setShowBag(false); setFinished(false); startRef.current = Date.now(); }).catch((e) => setMsg({ type: 'bad', text: e.message }));
  }, []);
  useEffect(() => { load(char); }, [char, load]);

  const lines: { text: string; source: string; id: string }[] = pool?.lines || [];
  const remaining = useMemo(() => lines.filter((l) => !used.includes(l.text)), [lines, used]);

  const submit = () => {
    const n = norm(input);
    if (n.length < 4) { setMsg({ type: 'info', text: '至少输入一句完整的诗句（4 字以上）' }); return; }
    if (finished) { setMsg({ type: 'info', text: '本局已结束，点「再来一局」继续。' }); return; }
    const hit = lines.find((l) => {
      const t = norm(l.text);
      return !used.includes(l.text) && (t.includes(n) || n.includes(t)) && n.length >= 4;
    });
    if (hit) {
      setUsed((u) => [...u, hit.text]);
      setScore((s) => s + 10);
      setInput('');
      setMsg({ type: 'ok', text: `接上了！「${hit.text}」——${hit.source}` });
    } else if (used.some((u) => norm(u).includes(n) || n.includes(norm(u)))) {
      setMsg({ type: 'info', text: '这一句已经用过啦，换一句试试。' });
    } else {
      setMsg({ type: 'bad', text: `题库里没有找到含「${char}」且未用过的这一句。可以打开「锦囊」看看提示。` });
    }
  };

  const finish = async () => {
    if (finished) return;
    setFinished(true);
    try {
      const res = await apiPost('/api/feihua/record', { char, score, lines: used.length, durationMs: Date.now() - startRef.current });
      toast(`本局结束：接出 ${used.length} 句，获得 ${res.xpEarned} XP`, 'success');
      refreshShell();
      const d = await apiGet(`/api/feihua/pool?char=${encodeURIComponent(char)}`);
      setPool(d);
    } catch (e: any) { toast(e.message || '记录失败'); }
  };

  return (
    <div>
      <PageHead
        title="飞花令"
        sub="古人行酒令的雅戏，也是最好的名句检索练习：抽一个令字，说出（输入）含有它的诗句。每接一句 +10 分，接满全部可得满分。"
        actions={<button className="btn btn-ghost btn-sm" onClick={() => nav('/recite?kind=mingju')}><BookOpen size={15} /> 去背名句</button>}
      />

      <div className="fh-hero">
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <Badge tone="coral"><Flower2 size={12} /> 诗词雅令</Badge>
            <span className="badge badge-ink" style={{ background: 'rgba(255,255,255,.14)' }}>题库 {lines.length} 句</span>
            <span className="badge badge-ink" style={{ background: 'rgba(255,255,255,.14)' }}>历史最佳 {pool?.best || 0} 分</span>
            <span className="badge badge-ink" style={{ background: 'rgba(255,255,255,.14)' }}>累计接出 {pool?.totalLines || 0} 句</span>
          </div>
          <div className="fh-title">飞花令 · 抽字接诗</div>
          <div className="fh-sub">选一个令字开始：不必按原句标点输入，只要写出含令字的诗句（连续 4 字以上即可判中）。</div>
          <div className="fh-chars">
            {(pool?.chars || ['月', '花', '风', '雨', '山', '水']).map((c: string) => (
              <button key={c} className={`fh-char ${char === c ? 'active' : ''}`} onClick={() => { setChar(c); }}>{c}</button>
            ))}
          </div>
        </div>
      </div>

      <div className="fh-stage">
        <div className="fh-panel">
          <div className="row between wrap" style={{ gap: 10 }}>
            <div className="fh-target">{char}<small>今日令字 · 含「{char}」的诗句</small></div>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn btn-soft btn-sm" onClick={() => setShowBag((v) => !v)}><Lightbulb size={14} /> {showBag ? '收起锦囊' : `打开锦囊（剩 ${remaining.length} 句）`}</button>
              <button className="btn btn-ghost btn-sm" onClick={() => load(char)}><RotateCcw size={14} /> 重开</button>
            </div>
          </div>

          <div className="fh-input-row">
            <input className="input" placeholder={`写出含有「${char}」的诗句，例如：____${char}____`} value={input} disabled={finished} onChange={(e) => setInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} />
            <button className="btn btn-primary" disabled={finished} onClick={submit}><Send size={15} /> 接令</button>
          </div>
          {msg && <div className={`fh-msg ${msg.type}`}>{msg.text}</div>}

          <div className="fh-score-row">
            <div className="fh-score"><b>{score}</b><span>本局得分</span></div>
            <div className="fh-score"><b>{used.length}/{lines.length}</b><span>已接句数</span></div>
            <div className="fh-score"><b>{pool?.best || 0}</b><span>历史最佳</span></div>
            <div className="fh-score"><b>{pool?.sessions || 0}</b><span>累计局数</span></div>
          </div>

          <div className="row mt-3" style={{ gap: 8, flexWrap: 'wrap' }}>
            {!finished ? <button className="btn btn-soft" onClick={finish}><Trophy size={15} /> 结束本局并记录</button>
              : <button className="btn btn-primary" onClick={() => load(char)}><RotateCcw size={15} /> 再来一局</button>}
            <button className="btn btn-ghost" onClick={() => nav('/recite?kind=mingju')}>去背更多名句 <ArrowRight size={14} /></button>
          </div>

          {showBag && (
            <div className="fh-lines">
              {remaining.length === 0 ? <div className="small muted">锦囊已空：含「{char}」的诗句都被你接完了！</div>
                : remaining.map((l) => (
                  <div key={l.id} className="fh-line"><b>{l.text}</b><span>{l.source}</span></div>
                ))}
            </div>
          )}
        </div>

        <div className="fh-panel">
          <div className="card-title"><Trophy size={17} /> 已接出的诗句</div>
          <div className="card-sub">每接对一句 +10 分；结束本局后按接出句数折算 XP（每局最多 25 XP，不打扰记忆曲线）。</div>
          <div className="fh-lines">
            {used.length === 0 && <div className="small muted mt-2">还没有接出诗句。提示：先想「{char}」在诗句里常出现的位置（开头、句中、结尾）。</div>}
            {used.map((t, i) => {
              const src = lines.find((l) => l.text === t)?.source || '';
              return <div key={t} className="fh-line"><b>第 {i + 1} 句</b>「{t}」<span>{src}</span></div>;
            })}
          </div>
          <div className="curve-note" style={{ marginTop: 14 }}>
            <Lightbulb size={15} />
            <span>飞花令考的是“按意象检索名句”的能力：同一轮月、同一场雨，在不同诗人笔下是不同的句子。把接不出的句子记下来，回背诵馆重点复习。</span>
          </div>
        </div>
      </div>
    </div>
  );
}
