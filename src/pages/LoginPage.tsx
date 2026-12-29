import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { User, Lock, ArrowRight, BookOpen, Brain, PenLine, Flower2, Sparkles, GraduationCap } from 'lucide-react';
import { apiPost, apiGet } from '../api';
import { useAuth } from '../auth';
import ReciteArt from '../components/ReciteArt';
import { STAGE_LIST, stageInfo, type StageId } from '../stages';

export default function LoginPage() {
  const nav = useNavigate();
  const { setUser } = useAuth();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [stage, setStage] = useState<StageId>('g1');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const info = stageInfo(stage);

  const submit = async () => {
    setErr(''); setBusy(true);
    try {
      const path = tab === 'login' ? '/api/auth/login' : '/api/auth/register';
      const body = tab === 'login'
        ? { username, password }
        : { username, password, displayName: displayName || username, stage };
      const d = await apiPost(path, body);
      setUser(d.user);
      nav('/', { replace: true });
    } catch (e: any) { setErr(e.message || '登录失败'); }
    setBusy(false);
  };

  const fillDefault = async () => {
    try {
      const d = await apiGet('/api/auth/me');
      if (d.defaultAccount) { setUsername(d.defaultAccount.username); setPassword(d.defaultAccount.password); }
    } catch { /* ignore */ }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-left">
          <div className="login-art">
            <ReciteArt scene="school" palette={['#10202a', '#3f7f9a', '#f2c14e']} glyph="文" showCaption={false} rounded={false} compact />
          </div>
          <div className="login-left-inner">
            <div className="row" style={{ gap: 11 }}>
              <div className="brand-mark login-mark">文</div>
              <div>
                <div className="login-brand">百日逆袭 · 中考语文</div>
                <div className="login-brand-sub">学段自适应 · 图景背诵 · 每日精读 · 题型攻略 · 专注自习</div>
              </div>
            </div>
            <div className="login-tagline">把古诗文、阅读题、作文<br />一样一样，练成自己的本事。</div>
            <div className="login-features">
              <div><span className="login-dot" /><span><b>四个学段</b>：小初衔接 / 初一 / 初二 / 初三，按学段决定每日练什么、练多少、怎么估分</span></div>
              <div><span className="login-dot" /><span><b>图景背记</b>：150 张背记卡（必背古诗文、文言实词虚词、名著、文学文化常识、字音字形、语病标点、作文素材）</span></div>
              <div><span className="login-dot" /><span><b>每日精读</b>：课内名篇精读 + 批注 + 检测，读一篇顶三篇</span></div>
              <div><span className="login-dot" /><span><b>知识点地图</b>：34 个初中语文知识点，<b>人话解读</b> + 考频 + 掌握度，直达练习</span></div>
              <div><span className="login-dot" /><span><b>方法与心态</b>：9 个可照做的学习方法、番茄钟与陪学小宠物「小墨」、情绪调节卡，专为初中生设计</span></div>
            </div>
            <div className="login-badges">
              <span><BookOpen size={12} /> 必背篇目全覆盖</span>
              <span><PenLine size={12} /> 150 张背记卡</span>
              <span><Brain size={12} /> 34 个知识点</span>
              <span><Flower2 size={12} /> 飞花令</span>
              <span><Sparkles size={12} /> AI 助学</span>
            </div>
          </div>
        </div>
        <div className="login-right">
          <div className="login-tabs">
            <button className={`login-tab ${tab === 'login' ? 'active' : ''}`} onClick={() => { setTab('login'); setErr(''); }}>登录</button>
            <button className={`login-tab ${tab === 'register' ? 'active' : ''}`} onClick={() => { setTab('register'); setErr(''); }}>注册新账号</button>
          </div>
          <div className="login-form">
            {tab === 'register' && (
              <>
                <div className="login-input-wrap">
                  <User size={16} />
                  <input className="input" placeholder="你的称呼（显示名，选填）" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
                </div>
                <div className="field">
                  <label><GraduationCap size={13} style={{ verticalAlign: -2 }} /> 你现在处于哪个学段？（注册后仍可在「设置」中修改）</label>
                  <div className="login-stage-row">
                    {STAGE_LIST.map((r) => (
                      <button key={r.id} type="button" className={`login-stage ${stage === r.id ? 'active' : ''}`} onClick={() => setStage(r.id)}>
                        <div className="lr-name">{r.label}</div>
                        <div className="lr-sub">{r.grade}</div>
                      </button>
                    ))}
                  </div>
                  <div className="hint">
                    当前选择：<b>{info.label}</b> —— {info.structureShort}。<br />{info.cognitive}<br />建议每天 {info.minutes} 分钟：{info.focuses.slice(0, 2).join('；')}。
                  </div>
                </div>
              </>
            )}
            <div className="login-input-wrap">
              <User size={16} />
              <input className="input" placeholder="用户名（2–20 位字母/数字/中文）" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
            </div>
            <div className="login-input-wrap">
              <Lock size={16} />
              <input className="input" type="password" placeholder="密码（至少 6 位）" value={password} onChange={(e) => setPassword(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') submit(); }} />
            </div>
            {err && <div className="login-err">{err}</div>}
            <button className="btn btn-primary login-submit" disabled={busy} onClick={submit}>
              {busy ? '请稍候…' : tab === 'login' ? '进入学习' : '创建账号并进入'} <ArrowRight size={16} />
            </button>
            {tab === 'login' && (
              <div className="login-hint">
                首次使用可直接登录默认本地账号：<b>student / 123456</b>（<button className="login-link" onClick={fillDefault}>一键填入</button>）。数据只保存在本机，登录后可在「设置」修改密码或注册独立账号。
              </div>
            )}
            {tab === 'register' && (
              <div className="login-hint">每个账号的背诵记忆、学习记录、计划与设置彼此隔离；注册后可随时在「设置」修改密码。</div>
            )}
          </div>
          <div className="login-foot">单机运行 · 数据留在本机 · AI 功能需系统注册码开启</div>
        </div>
      </div>
    </div>
  );
}

