import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Settings as SettingsIcon, KeyRound, ShieldCheck, ShieldAlert, Save, Download, Trash2, LogOut, Lock, Phone, User, CalendarDays, Clock3, Target, BookOpen, RefreshCw, Info, GraduationCap } from 'lucide-react';
import { apiGet, apiPost, apiPut, refreshShell } from '../api';
import { useAuth } from '../auth';
import { PageHead, useToast, Badge, Loading } from '../components/ui';
import { LICENSE_CONTACT, LICENSE_REQUIRED_TEXT } from '../license';
import { STAGE_LIST, stageInfo, type StageId } from '../stages';

export default function SettingsPage() {
  const nav = useNavigate();
  const toast = useToast();
  const { user, logout, setUser, refresh: refreshAuth } = useAuth();
  const [s, setS] = useState<any>(null);
  const [health, setHealth] = useState<any>(null);
  const [form, setForm] = useState({ user_name: '', exam_date: '', daily_minutes: 30, target_score: 96, new_per_day: 6 });
  const [stage, setStage] = useState<StageId>('g3');
  const [stageBusy, setStageBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState('');
  const [activating, setActivating] = useState(false);
  const [actMsg, setActMsg] = useState<{ type: string; text: string } | null>(null);
  const [pw, setPw] = useState({ oldPassword: '', newPassword: '', confirm: '' });
  const [pwBusy, setPwBusy] = useState(false);
  const [resetting, setResetting] = useState(false);

  const load = useCallback(async () => {
    try {
      const d = await apiGet('/api/settings');
      setS(d);
      setForm({ user_name: d.user_name || '', exam_date: d.exam_date || '', daily_minutes: Number(d.daily_minutes) || 30, target_score: Number(d.target_score) || 96, new_per_day: Number(d.new_per_day) || 6 });
      setStage((d.stage || 'g3') as StageId);
    } catch (e: any) { toast(e.message || '加载设置失败'); }
  }, [toast]);
  useEffect(() => { load(); apiGet('/api/health').then(setHealth).catch(() => {}); }, [load]);

  const savePrefs = async () => {
    setSaving(true);
    try {
      const d = await apiPut('/api/settings', { ...form, daily_minutes: Number(form.daily_minutes), target_score: Number(form.target_score), new_per_day: Number(form.new_per_day) });
      setS(d); toast('设置已保存，学习计划已按新参数重置', 'success'); refreshShell();
    } catch (e: any) { toast(e.message || '保存失败'); }
    setSaving(false);
  };

  const saveStage = async () => {
    setStageBusy(true);
    try {
      const d = await apiPut('/api/settings', { stage });
      setS(d); toast(`已切换为「${d.stageLabel}」，每日一练、攻略与估分将按该学段结构计算`, 'success');
      await refreshAuth(); refreshShell();
    } catch (e: any) { toast(e.message || '切换失败'); }
    setStageBusy(false);
  };

  const activate = async () => {
    if (!code.trim()) { setActMsg({ type: 'bad', text: '请粘贴注册码（以 GKL1. 开头的四段字符）' }); return; }
    setActivating(true); setActMsg(null);
    try {
      const d = await apiPost('/api/license/activate', { code: code.trim() });
      setActMsg({ type: 'ok', text: `${d.message}，AI 功能已开启` });
      setCode(''); await load();
    } catch (e: any) { setActMsg({ type: 'bad', text: e.message || '激活失败' }); }
    setActivating(false);
  };

  const changePw = async () => {
    if (pw.newPassword.length < 6) { toast('新密码至少 6 位', 'info'); return; }
    if (pw.newPassword !== pw.confirm) { toast('两次输入的新密码不一致', 'info'); return; }
    setPwBusy(true);
    try {
      await apiPost('/api/account/password', { oldPassword: pw.oldPassword, newPassword: pw.newPassword });
      toast('密码已修改，请用新密码重新登录', 'success');
      setUser(null); nav('/login', { replace: true });
    } catch (e: any) { toast(e.message || '修改失败'); }
    setPwBusy(false);
  };

  const resetAll = async () => {
    if (!window.confirm('确定清空当前账号的全部学习数据吗？（背诵记忆、学习记录、计划、练习与作文记录都会删除，账号与设置保留）此操作不可恢复。')) return;
    setResetting(true);
    try { await apiPost('/api/reset'); toast('学习数据已清空', 'success'); refreshShell(); await load(); }
    catch (e: any) { toast(e.message || '重置失败'); }
    setResetting(false);
  };

  if (!s) return <div className="card"><Loading text="正在读取设置…" /></div>;
  const lic = s.license || {};
  const info = stageInfo(stage);

  return (
    <div>
      <PageHead title="设置" sub="学段、学习节奏、系统注册码（AI 授权）、账号安全与数据管理。所有学习数据只保存在本机。" />

      <div className="two-col">
        <div className="grid" style={{ gap: 16 }}>
          <div className="st-card">
            <div className="row between wrap" style={{ gap: 8 }}>
              <div className="card-title"><GraduationCap size={17} /> 我的学段</div>
              <Badge tone="coral">{info.label}</Badge>
            </div>
            <div className="card-sub">每日一练按学段结构组卷；题型攻略只推荐本学段适用专项；六维能力的估分权重与「知识点地图」也随学段变化；新背内容按学段递进投放，不会把初三的篇目推给刚上初一的学生。</div>
            <div className="login-stage-row mt-2">
              {STAGE_LIST.map((r) => (
                <button key={r.id} type="button" className={`login-stage ${stage === r.id ? 'active' : ''}`} onClick={() => setStage(r.id)}>
                  <div className="lr-name">{r.label}</div>
                  <div className="lr-sub">{r.grade}</div>
                </button>
              ))}
            </div>
            <div className="row mt-2 wrap" style={{ gap: 8 }}>
              <button className="btn btn-primary btn-sm" disabled={stageBusy} onClick={saveStage}><Save size={14} /> {stageBusy ? '切换中…' : '保存学段'}</button>
              <span className="small muted">建议每天 {info.minutes} 分钟</span>
            </div>
            <div className="sy-stage-structure mt-2">
              <div className="strong" style={{ fontSize: 13 }}>{info.full} · 能力结构</div>
              {info.structure.map((row) => (
                <div key={row.name} className="sy-stage-row"><span>{row.name}</span><b>{row.score}</b><em>{row.note}</em></div>
              ))}
              <div className="small muted mt-1">{info.examTip} · {info.reciteNote}</div>
              <div className="small muted mt-1">认知特点：{info.cognitive}</div>
              <div className="small muted mt-1">心理提示：{info.mind}</div>
            </div>
          </div>

          <div className="st-card">
            <div className="card-title"><User size={17} /> 个人与学习节奏</div>
            <div className="card-sub">修改后会重新生成未来 7 天计划；每日新背量由系统按到期量与正确率再调节</div>
            <div className="grid mt-3" style={{ gap: 12, gridTemplateColumns: '1fr 1fr' }}>
              <div className="field">
                <label><User size={13} style={{ verticalAlign: -2 }} /> 称呼</label>
                <input className="input" value={form.user_name} maxLength={20} onChange={(e) => setForm({ ...form, user_name: e.target.value })} />
              </div>
              <div className="field">
                <label><CalendarDays size={13} style={{ verticalAlign: -2 }} /> 中考日期</label>
                <input className="input" type="date" value={form.exam_date} onChange={(e) => setForm({ ...form, exam_date: e.target.value })} />
              </div>
              <div className="field">
                <label><Clock3 size={13} style={{ verticalAlign: -2 }} /> 每日学习时长（分钟）</label>
                <input className="input" type="number" min={10} max={120} value={form.daily_minutes} onChange={(e) => setForm({ ...form, daily_minutes: Number(e.target.value) })} />
                <span className="hint">10–120 分钟；初中生建议 20–40 分钟，分两段完成</span>
              </div>
              <div className="field">
                <label><Target size={13} style={{ verticalAlign: -2 }} /> 目标分数（120 分制）</label>
                <input className="input" type="number" min={60} max={120} value={form.target_score} onChange={(e) => setForm({ ...form, target_score: Number(e.target.value) })} />
                <span className="hint">60–120 分（按多数地区中考语文 120 分制）</span>
              </div>
              <div className="field">
                <label><BookOpen size={13} style={{ verticalAlign: -2 }} /> 每日新背量（条）</label>
                <input className="input" type="number" min={3} max={12} value={form.new_per_day} onChange={(e) => setForm({ ...form, new_per_day: Number(e.target.value) })} />
                <span className="hint">3–12 条；实际会按到期量与正确率动态加减</span>
              </div>
              <div className="field" style={{ justifyContent: 'flex-end' }}>
                <button className="btn btn-primary" disabled={saving} onClick={savePrefs}><Save size={15} /> {saving ? '保存中…' : '保存设置'}</button>
              </div>
            </div>
          </div>

          <div className="st-card">
            <div className="card-title"><RefreshCw size={17} /> 学习进度与重置</div>
            <div className="st-row">
              <div><div className="st-row-title">内容总库</div><div className="st-row-sub">背记 {health?.recite ?? s.reciteCount ?? '—'} 条；精读 {health?.readings ?? '—'} 篇；题型攻略 {health?.playbooks ?? '—'} 个；范文 {health?.essaySamples ?? '—'} 篇；题目 {health?.questions ?? '—'} 道；必背篇目 {health?.poems ?? '—'} 篇</div></div>
              <button className="btn btn-soft btn-sm" onClick={() => nav('/recite')}>去背诵馆</button>
            </div>
            <div className="st-row">
              <div><div className="st-row-title">重新生成 7 天计划</div><div className="st-row-sub">按当前到期量与正确率重排未来 7 天任务</div></div>
              <button className="btn btn-soft btn-sm" onClick={async () => { await apiPost('/api/plan/regenerate'); toast('计划已重新生成', 'success'); refreshShell(); }}>重新生成</button>
            </div>
            <div className="st-row">
              <div><div className="st-row-title">导出学习数据（JSON 备份）</div><div className="st-row-sub">包含背诵记忆、每日记录、精读/练习/作文记录、计划、专注记录与飞花令记录</div></div>
              <a className="btn btn-soft btn-sm" href="/api/export" download><Download size={14} /> 导出备份</a>
            </div>
          </div>

          <div className="st-card st-danger">
            <div className="card-title" style={{ color: 'var(--coral-dark)' }}><Trash2 size={17} /> 危险操作</div>
            <div className="st-row">
              <div><div className="st-row-title">清空当前账号学习数据</div><div className="st-row-sub">只清空 {user?.displayName || user?.username} 的学习记录，账号、设置与系统注册码保留；操作不可恢复，建议先导出备份。</div></div>
              <button className="btn btn-danger-soft btn-sm" disabled={resetting} onClick={resetAll}><Trash2 size={14} /> {resetting ? '清空中…' : '清空学习数据'}</button>
            </div>
          </div>
        </div>

        <div className="grid" style={{ gap: 16 }}>
          <div className="st-card">
            <div className="row between wrap" style={{ gap: 8 }}>
              <div className="card-title"><KeyRound size={17} /> 系统注册码（AI 授权）</div>
              {lic.active ? <Badge tone="green"><ShieldCheck size={12} /> 已授权</Badge> : <Badge tone="amber"><ShieldAlert size={12} /> 未授权</Badge>}
            </div>
            <div className="card-sub">注册码为整机共享（与中考语文、数学等其它项目同一格式），激活后可使用 AI 助教、AI 讲解、AI 作文点评与 AI 学情建议；基础学习功能无需授权。</div>
            <div className="st-license mt-3">
              <span className={`st-license-dot ${lic.active ? 'on' : ''}`} />
              <span className="strong">{lic.active ? `有效期至 ${lic.expCn || lic.exp}` : (lic.reason === 'expired' ? `已于 ${lic.expCn || lic.exp} 过期` : '当前未激活')}</span>
              {lic.active && <span className="small muted">剩余 {lic.daysLeft ?? '—'} 天 · {lic.plan || 'VIP（AI助学）'}</span>}
            </div>
            <div className="field mt-3">
              <label>粘贴注册码</label>
              <textarea className="input" rows={3} placeholder="GKL1.xxxx.xxxx.xxxx" value={code} onChange={(e) => setCode(e.target.value)} style={{ fontFamily: 'monospace', fontSize: 12.5 }} />
            </div>
            <div className="row mt-2 wrap" style={{ gap: 8 }}>
              <button className="btn btn-primary" disabled={activating} onClick={activate}><KeyRound size={15} /> {activating ? '激活中…' : '保存并激活'}</button>
            </div>
            {actMsg && <div className={`fh-msg ${actMsg.type}`} style={{ marginTop: 10 }}>{actMsg.text}</div>}
            <div className="card card-soft mt-3">
              <div className="row" style={{ gap: 8 }}><Phone size={15} style={{ color: 'var(--coral)' }} /><span className="strong">获取注册码：{LICENSE_CONTACT.name}</span></div>
              <div className="mt-1" style={{ fontSize: 15, fontWeight: 700, letterSpacing: '.3px' }}>{LICENSE_CONTACT.phones.join(' / ')}</div>
              <div className="tiny muted mt-1">{LICENSE_REQUIRED_TEXT}</div>
            </div>
          </div>

          <div className="st-card">
            <div className="card-title"><Lock size={17} /> 修改密码</div>
            <div className="card-sub">修改成功后需要使用新密码重新登录</div>
            <div className="grid mt-3" style={{ gap: 10 }}>
              <div className="field"><label>原密码</label><input className="input" type="password" value={pw.oldPassword} onChange={(e) => setPw({ ...pw, oldPassword: e.target.value })} /></div>
              <div className="field"><label>新密码（至少 6 位）</label><input className="input" type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></div>
              <div className="field"><label>确认新密码</label><input className="input" type="password" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} /></div>
              <button className="btn btn-soft" disabled={pwBusy} onClick={changePw}><Lock size={15} /> {pwBusy ? '修改中…' : '修改密码'}</button>
            </div>
          </div>

          <div className="st-card">
            <div className="card-title"><SettingsIcon size={17} /> 账号</div>
            <div className="st-row">
              <div><div className="st-row-title">{user?.displayName || user?.username}</div><div className="st-row-sub">用户名：{user?.username} · 本地多用户，数据按账号隔离</div></div>
              <button className="btn btn-ghost btn-sm" onClick={async () => { await logout(); nav('/login', { replace: true }); }}><LogOut size={14} /> 退出登录</button>
            </div>
            <div className="st-row">
              <div><div className="st-row-title"><Info size={14} style={{ verticalAlign: -2 }} /> 关于本系统</div><div className="st-row-sub">百日逆袭 · 中考语文 v1.0 · 本地单机运行 · 端口 8794 · 数据目录 data/app.db；内容为教学原创与公版经典整理，范文为原创标杆文（非考场原文）。</div></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
