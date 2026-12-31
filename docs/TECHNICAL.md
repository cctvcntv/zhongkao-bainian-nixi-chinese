# 百日逆袭 · 中考语文 —— 项目技术文档

> 面向接手开发者：读完本文应能独立启动、修改内容、改动逻辑、跑测试、打发布包，并知道哪些地方是坑。
>
> | 项 | 值 |
> | --- | --- |
> | 应用版本 | v1.0.0（package.json `zhongkao-100-chinese`） |
> | 文档更新 | 2026-12-31（对应提交 `9b37f5d`） |
> | 运行形态 | 单机本地 Web 应用：Node 服务（SQLite） + React SPA（Vite 构建） |
> | 默认端口 | 服务 `8794`；Vite 开发 `5181`；冒烟测试 `8795` |
> | 远端仓库 | GitHub `cctvcntv/zhongkao-bainian-nixi-chinese` · Gitee `my2021eof/zhongkao-bainian-nixi-chinese` |
>
> 配套文档：[README.md](../README.md)（产品视角：做了什么、为什么这样做、验收与优化记录）。本文只讲**技术与实现**。

---

## 1. 项目概览

### 1.1 定位

- 初中版「百日逆袭」的**第一个学科样板（语文）**，目录结构、技术栈、学习闭环与同系列高考版（`d:\高考百日逆袭`）一致。
- 用「**学段**」替代高考版的「考区卷型」：`chu`（小初衔接）/ `g1`（初一）/ `g2`（初二）/ `g3`（初三）。学段决定：六维权重、每日组卷结构、估分换算、攻略/专项可见性、新背内容投放。
- 单机运行、数据留在本机（`data/app.db`），AI 功能需系统注册码。

### 1.2 技术栈

| 层 | 选型 | 版本/说明 |
| --- | --- | --- |
| 运行时 | Node.js | **≥ 22**（依赖内置 `node:sqlite` 的 `DatabaseSync`，启动时会有 `ExperimentalWarning`，脚本统一加 `--no-warnings`） |
| 后端 | Express | `^4.21.2`，无 ORM、无 TypeScript，纯 ESM（`"type": "module"`） |
| 数据库 | SQLite（`node:sqlite`） | 文件 `data/app.db`，WAL 模式，`PRAGMA foreign_keys=ON` |
| 前端 | React 18 + TypeScript 5.7 + Vite 6 | `react-router-dom` 6（`BrowserRouter`）、`recharts`（图表）、`lucide-react`（图标） |
| 样式 | 手写 CSS（3 个文件，无 CSS 框架） | CSS 变量主题；`styles-zh.css` 为中考版主题与新增组件 |
| AI | DeepSeek（OpenAI 兼容接口） | `https://api.deepseek.com/chat/completions`，模型 `deepseek-chat`，SSE 流式返回 |
| 测试 | 自研冒烟脚本 `scripts/smoke.mjs` | 49 项断言；独立端口 + 临时 DB，不污染开发数据 |

### 1.3 与高考版的差异（接手时最需要知道的三件事）

1. **学段替代考区**：`server/regions.js` 被 `server/stages.js` 替代；`user_prefs.province` 等字段为历史遗留（当前未使用，可忽略）；`users.stage` 列有旧库 `ALTER TABLE` 迁移。
2. **新增能力**：`/api/methods`（学习方法）、`/api/mindset`（心态）、`/api/focus`（番茄钟 + 陪学宠物「小墨」）；`RECITE_KINDS` 由 9 类扩为 **10 类**（新增 `mingzhu` 名著阅读）。
3. **呈现形式**：`src/styles-zh.css` 末尾追加了中考主题、学段选择器、番茄钟（`PomodoroClock.tsx`）、宠物（`FocusPet.tsx`）、右下角悬浮宠物入口（`.pet-fab`）。

---

## 2. 快速上手（接手第一天）

```powershell
cd "d:\中考百日逆袭\百日逆袭（语文）"
npm install
npm run dev        # 服务端 8794 + Vite 5181（/api 代理到 8794），浏览器打开 http://localhost:5181
```

或者分离运行（脚本和调试时更常用）：

```powershell
npm run build                          # 构建前端到 dist/
npm start                              # http://127.0.0.1:8794
$env:PORT='8796'; npm start            # 本机 8794 被其他学科占用时换端口
node --no-warnings server/index.js     # 等价于 npm start
```

- 默认账号：`student / 123456`（首次启动自动创建；登录页有「一键填入」）。
- 数据文件：`data/app.db`（已 git 忽略）。删掉它相当于重置整机数据，下次启动自动重建并生成默认账号。
- **内容 JSON 在进程启动时一次性读入内存**，改 `data/*.json` 后需重启 Node 进程才生效（Vite 热更新不影响服务端内存）。
- 常用脚本：

| 命令 | 作用 |
| --- | --- |
| `npm run dev` | `concurrently` 同时起 Node 服务与 Vite |
| `npm run build` | `vite build` → `dist/`（**git 忽略**） |
| `npm start` | `node --no-warnings server/index.js` |
| `npm run typecheck` | `tsc --noEmit`（只检查 `src/`，服务端是纯 JS 无类型检查） |
| `npm run smoke` / `npm test` | 启动临时实例跑 49 项冒烟断言（`SMOKE_PORT` 默认 8795，临时库在系统 temp 目录，结束自动清理） |

### 2.1 环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `PORT` | `8794` | 服务监听端口 |
| `HOST` | `127.0.0.1` | 仅本机监听（局域网访问需自行改，注意未做 CSRF/限流） |
| `APP_DB_PATH` | `data/app.db` | 数据库文件路径（冒烟测试用临时路径） |
| `DEEPSEEK_BASE_URL` | `https://api.deepseek.com` | 兼容代理/网关时可改；AI Key 来自注册码，不走环境变量 |
| `SMOKE_PORT` | `8795` | 仅 `scripts/smoke.mjs` 使用 |

### 2.2 接手后的 10 分钟自检

1. `npm run typecheck` → 0 错误。
2. `npm run smoke` → `通过 49 项，失败 0 项`。
3. 打开 `http://127.0.0.1:8794/api/health`，应返回：`recite:150, readings:8, playbooks:14, essayPrompts:5, essaySamples:3, sets:15, questions:49, syllabusPoints:34, poems:110, stages:4, methods:9, mindset:8, dailyCount:6`。
4. 浏览器登录后看首页、/focus、/recite、/practice/set-daily；桌面 1440px 与手机 390px 各看一遍。

---

## 3. 目录结构与文件职责

```
百日逆袭（语文）/
├─ package.json / package-lock.json / tsconfig.json / vite.config.ts / index.html
├─ README.md                      # 产品说明（设计依据、内容体系、验收记录）
├─ LICENSE
├─ docs/
│  └─ TECHNICAL.md                # 本文档
├─ data/                          # 内容资产（纯 JSON，只读加载；app.db 运行时生成，git 忽略）
│  ├─ recite-*.json               # 10 个文件，150 张背记卡
│  ├─ readings-a.json / readings-b.json   # 8 篇精读
│  ├─ playbooks.json / playbooks-extra.json / playbooks-stage.json  # 14 个题型攻略
│  ├─ practice.json / practice-extra.json / practice-stage.json     # 15 题组 + 49 题
│  ├─ syllabus.json               # 6 模块 34 知识点 + howTo
│  ├─ syllabus-poems.json         # 110 篇必背篇目
│  ├─ essays.json                 # 5 作文题 + 3 范文
│  ├─ feihua.json                 # 44 句飞花令
│  ├─ methods.json                # 5 原理 / 9 方法 / 7 天节奏 / 4 学段方案
│  └─ mindset.json                # 8 情绪卡 / 6 困惑 / 6 金句
├─ scripts/
│  └─ smoke.mjs                   # 冒烟测试（子进程 + 临时库 + 49 断言）
├─ server/                        # 后端（纯 ESM JavaScript）
│  ├─ index.js        (372 行)   # 入口：中间件、全部路由、静态托管、listen
│  ├─ db.js           (232 行)   # SQLite 封装、建表/迁移、用户与令牌、内容资产加载
│  ├─ stages.js       (88 行)    # 学段元数据（服务端权威）
│  ├─ engine.js       (1002 行)  # 学习引擎：记忆模型、队列、组卷、画像、计划、宠物、飞花令
│  ├─ ai.js           (150 行)   # DeepSeek 接入、SSE 流式、初中版提示词
│  ├─ license.js      (92 行)    # 注册码加解密与校验
│  └─ licenseService.js (27 行)  # 授权状态读取（settings → license）
└─ src/                           # 前端（React + TS）
   ├─ main.tsx                    # 入口，依次引入 styles.css → styles-extra.css → styles-zh.css
   ├─ App.tsx                     # 路由、侧栏/底栏导航、Layout、登录门禁、右下角悬浮小墨
   ├─ api.ts                      # apiGet/apiPost/apiPut/apiStream + 事件派发 + 语音/文本工具
   ├─ auth.tsx                    # AuthProvider / useAuth（user、stage、stageLabel）
   ├─ stages.ts                   # 学段元数据（前端展示副本，需与 server/stages.js 同步）
   ├─ license.ts                  # 授权联系人文案常量
   ├─ components/
   │  ├─ ui.tsx                   # Stars/Ring/StatusDot/Badge/Loading/Empty/Modal/Toast/Bar/PageHead/StateBadge
   │  ├─ ReciteArt.tsx            # 22 种场景的原创 SVG 图景插画
   │  ├─ PomodoroClock.tsx        # 可爱番茄钟 SVG（进度环 + 表情 + 状态动画）
   │  ├─ FocusPet.tsx             # 陪学宠物「小墨」4 形态 SVG + 动画
   │  ├─ AiExplainModal.tsx       # AI 讲解弹窗（流式）
   │  ├─ LicenseRequiredModal.tsx # 监听 license:required 事件弹出注册码引导
   │  └─ Markdown.tsx             # 轻量 Markdown 渲染（AI 输出用）
   ├─ pages/                      # 24 个页面（见 §6.4）
   ├─ styles.css                  # 基础样式与布局（含侧栏、通用组件、部分媒体查询）
   ├─ styles-extra.css            # AI 助学/注册码/历史小游戏样式（部分为高考版遗留，未使用）
   └─ styles-zh.css               # 中考主题变量、新增组件、番茄钟/宠物、移动端微调（追加在最后，优先级最高）
```

> `styles-extra.css` 中保留了高考版小游戏（俄罗斯方块、推箱子等）的历史样式，当前页面未引用，删除前请全局确认无 `className` 引用。

---

## 4. 系统架构与请求链路

```
┌──────────────────────────── 浏览器（React SPA）────────────────────────────┐
│  BrowserRouter  ── App.tsx(Layout)  ── pages/*                              │
│      │  apiGet / apiPost / apiPut / apiStream(fetch, 同源, Cookie zkt_token)│
└──────┼──────────────────────────────────────────────────────────────────────┘
       │  HTTP /api/*
       ▼
┌──────────────────────────── Express（server/index.js）─────────────────────┐
│ 1. express.json(2mb)                                                        │
│ 2. 鉴权中间件：/api/*（除 AUTH_FREE）解析 Cookie → auth_tokens → req.uid    │
│ 3. requireLicense：挂载 /api/ai/*（未授权返回 403 LICENSE_REQUIRED）        │
│ 4. 路由层：参数校验 → 调用 engine/db/ai/license                              │
│ 5. express.static(dist) + SPA 回退（非 /api 路径回 index.html）             │
└──────┬───────────────────────────────┬──────────────────────────┬───────────┘
       │                               │                          │
       ▼                               ▼                          ▼
  engine.js  ── 读写 ──►  db.js（SQLite data/app.db）         ai.js ──► DeepSeek API
       │                 + 启动时读入内存的 data/*.json（只读）     （SSE 转发）
       └─ stages.js（学段元数据）                        license.js / licenseService.js（settings 表）
```

关键约定：

- **前后端只通过 `/api/*` JSON 通信**；AI 接口为 `text/event-stream`。开发模式由 Vite 把 `/api` 代理到 `http://127.0.0.1:8794`。
- 前端没有全局状态库：鉴权放 `AuthProvider`，其余每页 `useState` + `useEffect` 自行拉取；跨组件刷新用三个 `window` 事件：
  - `shell:refresh` → `App.tsx` 重新拉 `/api/today` 刷新侧栏摘要（学习/专注完成后由 `refreshShell()` 触发）。
  - `auth:unauthorized` → `AuthProvider` 清空 user 回登录页（任意 API 返回 401 时由 `api.ts` 派发）。
  - `license:required` → `LicenseRequiredModal` 弹出注册码引导（403 且 `code==='LICENSE_REQUIRED'` 时派发）。
- 所有接口失败统一 `{ error: string }`，由 `wrap()` 统一转 HTTP 状态码并打印 `[api error]`。

---

## 5. 后端详解

### 5.1 入口与中间件（server/index.js）

启动顺序：

1. `initDefaultUser()`：若不存在 `student` 则创建（`student / 123456`，显示名「同学」，学段 `g3`）。
2. `express.json({ limit: '2mb' })`。
3. 鉴权中间件（见 5.2）。
4. `app.use('/api/ai', requireLicense)`：AI 全部接口统一门禁。
5. 路由注册（§5.8）。
6. 静态托管：若 `dist/` 存在，`express.static(dist, { index: false })` + `app.get('*')` 回退 `dist/index.html`（`/api/*` 不拦截，落到最后 404 JSON）。
7. `app.listen(PORT, HOST)`，控制台打印启动信息与内容计数。

统一错误包装：

```js
const wrap = (fn) => (req, res) => Promise.resolve(fn(req, res)).catch((e) => { ... });
// e.status 在 400–599 时沿用，否则 500；响应 { error: e.message }
```

### 5.2 鉴权与会话

- Cookie 名 `zkt_token`：`HttpOnly; Path=/; SameSite=Lax; Max-Age=2592000`（30 天）。
- 表 `auth_tokens(token PK, user_id, created_at, expires_at)`：登录/注册时 `createToken()` 生成 32 字节随机 hex；每次请求 `getUserIdByToken()` 校验过期（过期即删除）。
- 免鉴权白名单 `AUTH_FREE`：`/api/health`、`/api/auth/login`、`/api/auth/register`、`/api/auth/me`、`/api/auth/logout`。其余 `/api/*` 未登录一律 `401 {error:'未登录或登录已过期'}`。
- 通过鉴权后挂载：`req.user`（`getUserById` 的公开结构）、`req.uid`、`req.token`、`req.stage = normalizeStage(user.stage)`。
- 注册校验：用户名 `/^[a-zA-Z0-9_\u4e00-\u9fa5]{2,20}$/`（统一转小写）、密码 ≥ 6 位、学段必须为 `chu|g1|g2|g3`（`resolveStageInput` 抛错 → 400）。
- 密码：`scryptSync(password, salt, 32)`，salt 为 12 字节随机 hex，存为 `salt:hash`；比较用 `timingSafeEqual`。
- 改密：`POST /api/account/password` 校验旧密码 → 写新盐新哈希 → 删除该用户全部 token → 清 Cookie（前端需重新登录）。
- 登出：删除当前 token 并清 Cookie。
- 注册/登录成功返回 `{ user: publicUser }`，其中含 `stage` 与 `prefs`。

### 5.3 学段体系（server/stages.js）

导出：`STAGES`、`STAGE_META`、`EXCLUSIVE_SETS`、`normalizeStage`、`stageMeta`、`stageLabel`、`stageWeights`、`stageRank`、`allowedSetIds`、`setAllowedForStage`、`setOwnerStage`。

每个学段的元数据字段：

| 字段 | 用途 |
| --- | --- |
| `label` / `full` / `grade` / `order` | 展示与排序（order 1–4 也是 `stageRank`） |
| `structureText` | 卷面/能力结构说明（首页、练习页、设置页展示） |
| `reciteNote` / `examTip` / `cognitive` / `mind` / `focuses[]` | 背诵建议、备考提示、认知特点、心理提示、阶段重点（设置/登录/AI 提示词引用） |
| `minutes` | 建议每日学习时长 |
| `weights{accum,reading,wenyan,shige,yuyong,writing}` | 六维权重，用于估分与画像展示（`Σ=1`） |
| `buckets[[setId,count],…]` | 每日一练组卷配方（见 §5.5.6） |

四学段配置摘要：

| 学段 | 建议时长 | 六维权重（积累/阅读/文言/古诗/运用/写作） | 组卷 buckets |
| --- | --- | --- | --- |
| `chu` 小初衔接 | 20 | .30/.22/.10/.08/.12/.18 | `pb-ziyin×2, pb-jishi×1, pb-moju×1, pb-gushi×1, pb-xiaochu×1` |
| `g1` 初一 | 25 | .26/.24/.14/.08/.10/.18 | `pb-jishi, pb-wenyan, pb-moju, pb-ziyin, pb-mingzhu, pb-g1` 各 1 |
| `g2` 初二 | 30 | .22/.26/.16/.10/.10/.16 | `pb-jishi, pb-shuoming, pb-wenyan, pb-gushi, pb-mingzhu, pb-g2` 各 1 |
| `g3` 初三 | 40 | .20/.26/.16/.10/.10/.18 | `pb-ziyin, pb-bingju, pb-wenyan, pb-jishi, pb-gushi, pb-moju` 各 1 |

学段专属题组 `EXCLUSIVE_SETS = { chu:['pb-xiaochu'], g1:['pb-g1'], g2:['pb-g2'], g3:['pb-g3'] }`：

- `setAllowedForStage(setId, stage)`：专属题组只有本学段可练；`getPracticeSet`/`submitPractice` 对跨学段请求抛 404；
- `allowedSetIds(stage, allSetIds)`：过滤列表（当前主要用于列表展示）；
- `setOwnerStage(setId)`：反查归属学段（用于前端显示「XX专属」徽标与 404 文案）。

`normalizeStage(s)`：非法值回退为 `g3`；**写接口**（注册、`PUT /api/settings`）用 `db.js` 的 `resolveStageInput()`，非法值直接抛错 400，避免静默降级。

> ⚠️ 前端 `src/stages.ts` 是本文件的展示副本（多了 `structure[]`、`structureShort`、`features`、`writingNote`、`registerSub`）。**改学段结构/权重/组卷时两处必须同步修改**（前端展示用 + 服务端计算用）。

### 5.4 数据层（server/db.js）

#### 5.4.1 内容资产加载

- `readJson(name, fallback)`：读 `data/<name>`，失败返回 fallback（**不会报错**，字段写错时注意用 `/api/health` 核对计数）。
- `readJsonGroup('recite-')`：把 `data/` 下所有以 `recite-` 开头、`.json` 结尾的文件按文件名排序后合并为数组 → `RECITE`（150 条）。
- 其余：`READINGS`（a+b）、`PLAYBOOKS`（三个文件按 `order` 排序）、`ESSAYS`→`ESSAY_PROMPTS`/`ESSAY_SAMPLES`、`FEIHUA`、`PRACTICE_SETS`（三个文件的 sets 去重合并）、`QUESTIONS`、`SYLLABUS`、`POEMS`、`METHODS`、`MINDSET`。
- 导出 `Map` 索引：`RECITE_MAP/READING_MAP/PLAYBOOK_MAP/PROMPT_MAP/SAMPLE_MAP/SET_MAP/QUESTION_MAP`。
- `RECITE_KINDS`（10 类，顺序即前端 Tab 顺序）：`mingju 必背古诗文`、`shici 文言实词`、`xuci 文言虚词`、`wenxue 文学常识`、`changshi 文化常识`、`mingzhu 名著阅读`、`chengyu 易错成语`、`ziyin 字音字形`、`yuyong 语病标点`、`sucai 作文素材`。
  > 前端 `src/pages/TodayPage.tsx` 里的 `KIND_NAME` 也硬编码了一份 id→中文名；新增 kind 时两边都要改（并同步 `engine.js` 的 `KIND_ORDER`）。

#### 5.4.2 用户偏好

- `USER_DEFAULTS`：`user_name:'同学'`, `exam_date:'2027-06-16'`, `daily_minutes:'30'`, `target_score:'96'`, `new_per_day:'6'`, `stage:'g3'`, `province:''`（`province` 为高考版遗留，**当前无逻辑读取，勿依赖**）。
- `getUserPrefs(uid)`：默认值叠加 `user_prefs` 表（只认 `USER_DEFAULTS` 中存在的 key）。
- `setUserPref(uid, key, value)`：UPSERT。
- `DEFAULT_USER = { username:'student', password:'123456', displayName:'同学', stage:'g3' }`。

#### 5.4.3 数据表（15 张，全部 `CREATE TABLE IF NOT EXISTS`）

| 表 | 主键/索引 | 字段与说明 |
| --- | --- | --- |
| `users` | `id` 自增；`username UNIQUE` | `username, display_name, password_hash('salt:hash'), stage DEFAULT 'g3', created_at, last_login_at`。旧库若无 `stage` 列启动时 `ALTER TABLE` 补齐（高考版遗留库为 `region` 列，不会自动迁移数据，仅补列） |
| `user_prefs` | `(user_id, key)` | `value TEXT`；所有学习偏好键值对 |
| `auth_tokens` | `token` | `user_id, created_at, expires_at`（30 天） |
| `daily` | `(user_id, date)` | 按天埋点：`xp, rec_new, rec_review, readings, practice, essays, minutes, correct, total`。日期为本地 `YYYY-MM-DD` |
| `activity` | `id`；索引 `(user_id,date)` | 明细事件：`date, kind, ref, correct, duration_ms, hour, created_at`。kind：`recite/reading/practice/essay/plan/feihua/focus/playbook/ai` |
| `item_memory` | `(user_id, item_id)`；索引 `(user_id,due_at)` | FSRS 记忆状态：`state('new'/'learning'/'review'/'mastered'), stability S, difficulty D, reps, lapses, interval_days, due_at(ISO), last_review_at, last_rating, created_at, updated_at` |
| `reading_attempts` | `id` | `reading_id, score, total, duration_ms, answers_json, finished_at` |
| `practice_attempts` | `id` | `set_id, score, total, duration_ms, answers_json, detail_json(逐题判分明细), created_at` |
| `essay_attempts` | `id` | `sample_id, words, content, created_at` |
| `plan_tasks` | `id` | 7 天计划：`date, kind, title, subtitle, minutes, target_count, href, priority, done, completed_at, source('adaptive'), created_at` |
| `feihua_sessions` | `id` | `char, score, lines, duration_ms, created_at` |
| `pet` | `user_id` | 陪学宠物：`name DEFAULT '小墨', xp, total_sessions, total_minutes, last_focus_date, updated_at`（每用户 1 行，懒创建） |
| `focus_sessions` | `id` | 专注流水：`minutes, mode('focus'), ref, created_at(UTC ISO)` |
| `settings` | `key` | 全局键值：`license_code / license_exp / license_plan / license_activated_at / llm_provider / llm_base_url / llm_model` |
| `meta` | `key` | 预留，当前未使用 |

其他函数：`resetUserData(uid)` 清空 `item_memory, daily, activity, reading_attempts, practice_attempts, essay_attempts, plan_tasks, feihua_sessions, focus_sessions, pet`（不删用户与 token）；`getSetting/setSetting`。

> **时区注意**：`daily.date`、`todayStr()` 都用**服务器本机本地时间**；而 `focus_sessions.created_at` 存 UTC ISO，`getFocusState` 用 SQLite `date(created_at,'localtime')` 换算本地日期后再比对（避免凌晨 0–8 点算到昨天）。新增按天统计的表请沿用同一约定。

### 5.5 学习引擎（server/engine.js）

模块很大，按子系统拆解。所有函数都是同步 SQLite 调用（`node:sqlite` 同步 API）。

#### 5.5.1 日期与等级工具

- `dateStr(d)` → 本地 `YYYY-MM-DD`；`shiftDate(ds, n)`、`dayDiff(a, b)`（按中午 12:00 避免夏令时）、`todayStr()`、`weekLabel`、`daysLeftOf(exam_date)`（默认 `2027-06-16`）。
- `levelOf(xp)`：`level = floor(sqrt(xp/50)) + 1`，`nextLevelXp = 50*level²`，`prevLevelXp = 50*(level-1)²`。
- `getStreakInfo(uid)`：连续学习天数（今天没学则从昨天起算，不断档）、历史最长、本周活跃天数（周一到今天）、`weekGoal=5`、累计活跃天数。
- `bumpDaily(uid, patch, date)`：只接受白名单字段 `xp, rec_new, rec_review, readings, practice, essays, minutes, correct, total` 的数值累加。
- `logActivity(uid, {kind, ref, correct, durationMs, hour})`。

#### 5.5.2 FSRS 风格记忆模型

常量：`FSRS = { DECAY: -0.5, FACTOR: 19/81, TARGET_RETENTION: 0.9 }`。

- 幂律保持率：`retrievability(S, t) = (1 + FACTOR·t/S)^DECAY`（`t=S` 时恰为 0.9）。
- 对照曲线：`ebbinghaus(S, t) = 0.9^(t/S)`（仅记忆实验室展示用）。
- 目标保持率对应的间隔：`intervalForRetention(S, R) = (S/FACTOR)·(R^(1/DECAY) − 1)`，下限 0.25 天。
- `schedule(mem, rating, now)`：rating `1 忘记 / 2 模糊 / 3 认识 / 4 秒懂`
  - 新卡：`S = [0.4, 1.2, 2.4, 4.5][rating-1]`，`D = clamp(5.5 − (rating−3)·1.3, 1, 10)`，`reps=1`。
  - 复习：先算 `R = retrievability(S, 距上次/天)`；`rating=1` → `lapses+1`，`D+1.2`，`S=max(0.25, 0.25S)`，间隔固定 10 分钟；否则
    `bonus = [_,_,0.9,1.3,1.9][rating]`，`diffFactor = clamp((11−D)/6, 0.45, 1.6)`，
    `growth = 1 + bonus·max(0.025, 1−R)·4·diffFactor`，`S = clamp(S·growth, 0.3, 365)`，`D += 0.25(2) / 0 / −0.45(4)`；间隔按 90% 保持率计算。
  - 状态：`reps<=1 → learning`；否则 `S>=14 && reps>=3 → mastered`，其余 `review`。
- `memoryR(row)`：当前保持率 `retrievability(S, 距 last_review_at 天数)`。
- `previewRatings(row)`：给「学习页」四个评分按钮预览下次间隔。
- `serializeMemory(row)`：对外序列化（state/stability/difficulty/reps/lapses/intervalDays/intervalLabel/dueAt/lastReviewAt/lastRating/retrievability）。评分 1 且间隔 <0.02 天时 `intervalLabel` 显示「10 分钟」。

#### 5.5.3 队列与学段投放

- `orderedForStage(stage)`：**最近发展区原则** —— 只保留 `stage` 等级 ≤ 当前学段的卡片，按「当前学段优先（降序）→ kind 顺序 → 考频降序 → id」排序。
- `adaptNewTarget(uid, prefs, dueCount)`：动态每日新背量 `target`：
  - 基数 `clamp(new_per_day, 3, 12)`；
  - 到期 ≥30 → 上限 5；≥20 → 上限 6；≤5 → +1；
  - 近 7 天练习正确率（总数 ≥5 才计入）：<72% → −2；>86% → +2；
  - 每日时长 ≤20 分钟 → 上限 6；最终 `clamp(target, 3, 12)`，`reason` 文案随结果变化。
- `buildQueue(uid, prefs, {mode, limit, kind})`：`mode = mixed|review|new`；
  - review：到期卡片按 `due_at` 升序；
  - new：`orderedForStage` 中未学过的，取 `min(limit, max(今日剩余新背, 1))`；
  - mixed：到期在前、新卡补足（当日新额已满则只返回到期/兜底 5+3）；每项带 `{item, isNew, memory, preview}`。
  - 返回 `counts: {due, newRemaining, newTarget, targetReason, recNewToday, recReviewToday, totalTracked}`。
- `studyItem(uid, itemId, {rating, responseMs})`：写 `item_memory`（新卡 INSERT / 旧卡 UPDATE），计 XP：**新卡好 12 / 新卡差 6；复习好 7 / 复习差 2**（好 = rating ≥3）；`bumpDaily` 记 `rec_new` 或 `rec_review`、`correct`、`total`；`logActivity(kind='recite')`；返回 `{memory, preview, result, xpEarned, requeue(rating===1), item}`。
- `pickTodayItem(uid)`：优先「本学段池里第一张没学过的」→ 最弱一张（保持率最低）→ 按日期轮转。
- `forecastDue(uid, 7)`：未来 7 天到期预测（已逾期统一算进「今天」）。

#### 5.5.4 今日四环（getToday）

返回结构（前端 `TodayPage.tsx` 消费）：

- `stage`（学段元数据）、`summary`（userName、examDate、daysLeft、streakDays、xp/level/nextLevelXp、mastered、tracked、due、newTarget、avgRetention、estimated、scoreLabel、reciteTotal、structureText、syllabusPassed/Total、poemsMastered/Total 等）。
- `rings[4]`：
  1. `review`：`done=今日 rec_review`，`total=当前到期 + 今日已复习`，分钟 `max(3, 0.4×total)`，href `/study?mode=review`；
  2. `new`：`done=min(今日 rec_new, target)`，`total=target`，分钟 `round(target×1.4)`，href `/study?mode=new`；
  3. `reading`：`done=今日是否读过（0/1）`，href `/reading/<今日推荐 id>`；
  4. `practice`：`done=今日是否练过（0/1）`，href `/practice/set-daily`。
- `progress`：四条环完成率平均值取整（无有效环则 0）。
- `dueList`：最该复习的 4 条（按保持率升序）。
- `todayItem / todayReading / todayPlaybook / todaySample`：按日期轮转（`pickByDate(list, salt)`：`(|dayDiff(today,'2026-01-01') + salt|) % length`）。
- `forecast`、`prefs`、`daily`、`focus`（专注状态）。

#### 5.5.5 每日精读

- `getReadingList(uid)`：返回列表 + 每篇 `attempts`、`best`（百分制最高）、`lastAt`、`quizCount`。
- `getReading(uid, id)`：`publicReading()` 会**剥掉 `quiz[].answer/explain`** 防泄题，只留 `{q, options}`；附最近 5 次历史。
- `submitReading(uid, id, {answers, durationMs})`：`answers` 为选项下标数组；逐题判分；XP = `12 + 得分×5`；写 `reading_attempts`、`bumpDaily({readings:1,...})`、`logActivity('reading')`；返回 `{score, total, detail(含答案与解析), xpEarned}`。

#### 5.5.6 题型攻略 / 每日一练 / 组卷

**题型攻略（playbooks）**：

- 可见性由 `stages` 字段决定：缺省或 `['all']` 视为通用（`isCommon`）；否则 `ownerStage = stages[0]`，`forStage = stages.includes(当前学段)`。
- `getPlaybooks(uid, stage)`：列表（附 `drillCount`＝以该 id 为 `sets` 的题目数、`viewed/lastAt` 来自 `activity(kind='playbook')`）。
- `getPlaybook(uid, id, {markViewed, stage})`：详情 + `hasSet`（是否存在同名题组）。`?view=1` 时写一条 `activity(kind='playbook')`。
- 注意：**攻略 id 与题组 id 是两个命名空间**。通用攻略（如 `pb-jishi`）与题组同名；学段专属攻略是 `pb-xiaochu-yuwen / pb-g1-yuwen / pb-g2-yuwen / pb-g3-yuwen`，对应可练的学段专项题组是 `pb-xiaochu / pb-g1 / pb-g2 / pb-g3`，两者不同名（`hasSet=false`、`drillCount=0`）。需要联动时请在攻略 JSON 或前端做映射。

**每日一练（set-daily）**：

- `DAILY_COUNT = 6`（初中生 10 分钟内可完成）。
- `buildDailySet(stage, date)`：按学段 `buckets` 依次取题：
  - `seed = |dayDiff(date, '2026-01-01')|`；
  - 第 i 个 bucket 的起点 `(seed + i*5) % pool.length`，按环形顺序取 `count` 道且不重复；
  - 不足 6 题时，从 `sets` 包含 `set-daily` 的兜底题里补；仍不足则返回更少。
  - 结果：**同一学段同一天固定，不同日期轮转**（注册新账号当天看到的每日一练相同）。
- `getPracticeSets(uid, stage)`：15 个题组，带 `count`（set-daily 固定为 6，其余为真实题数）、`attempts/best/lastAt`、`ownerStage/ownerLabel/forStage`。
- `getPracticeSet(uid, setId, stage)`：`set-daily` 走 `buildDailySet`；其他校验存在性与学段（跨学段 404），返回 `publicQuestion` 列表。
- `publicQuestion(q)`：`choice` 不发 `answer`、`fill` 不发 `answerText`/`accept`；`short` 必须发 `answerText`（前端「写完了，对照参考答案」自评）。
- `submitPractice(uid, setId, {answers, questionIds, durationMs, stage})`：
  - `answers[qid]` 约定：`choice → {choice: 0-based 下标}`；`fill → {text}`；`short → {self: true, text}`。
  - 判分：`choice` 下标相等；`fill` 先 `normText`（去空白与中英文标点），再与 `[answerText, ...accept]` 比较（完全相等，或较长时允许包含关系）；`short` 以 `self` 为准。
  - `set-daily` 提交时只接受 `questionIds` 中属于本学段 buckets（或 `set-daily`）的题，防止客户端伪造题号。
  - 写入 `practice_attempts`（含逐题 `detail_json`）；XP = `8 + 得分×4`；`bumpDaily({practice:1, xp, correct, total, minutes})`；返回 `{score, total, accuracy, detail, xpEarned}`。**detail 里包含正确答案与解析**，前端用于逐题讲解与 AI 讲解入参。

#### 5.5.7 作文工坊

- `getEssays(uid)`：5 个题面（含审题要点、立意方向、素材、结构）+ 3 篇范文摘要（`paragraphCount`、`words`、`attempts`）。
- `getEssaySample(uid, id)`：范文全文 + 关联题面 + 最近 3 次仿写记录。
- `submitEssayAttempt(uid, id, {content})`：记录字数与正文（截断 2 万字），XP 10，`bumpDaily({essays:1, xp:10})`。

#### 5.5.8 学习计划（7 天滚动）

- `ensurePlan(uid, prefs, force)`：为今天起 7 天补建计划（每天 4 条：间隔复习 / 图景新背 / 每日精读 / 每日一练）；`force=true` 先删 `date>=today`。
- `createPlanDay`：每条任务的标题、分钟、目标数都按当天真实数据生成（如到期量、`adaptNewTarget` 结果、`pickByDate` 轮到的精读）。
- `reconcileToday(uid)`：读取计划时按 `daily` 自动把已完成的任务标 `done`（review/new 看次数是否达标，reading/practice 看是否 ≥1）。
- `getPlan(uid)`：返回 7 天 `days[]`、`todayTasks`、`summary`（今日完成数、周完成数、剩余分钟、逾期未完成数、预计周分钟）。
- `togglePlanTask(uid, id, done)`：手动勾选/取消；勾选时 +3 XP 并写 `activity(kind='plan')`。
- 触发重建的时机：`PUT /api/settings` 有任何字段变化时删除 `plan_tasks(date>=today)`，下次读计划自动按新设置重建；`POST /api/plan/regenerate` 强制重建。

#### 5.5.9 学情画像（getStats）与估分

`getStats(uid, stage)` 是最大的聚合函数，返回：

- 基础：`level/xp/nextLevelXp/todayXp/streakDays/bestStreak/weeklyActive/totalActiveDays/daysLeft/examDate/targetScore`。
- `recite`（`getReciteCounts`：tracked/due/mastered/learning/review/total/avgRetention/byKind）、`accuracy`、`practice{attempts,avg,byCategory}`。
- **六维能力** `skills[6]`：`{key, name, value(0–100), detail, weight(百分数), fullScore}`：
  - `accum 积累`：`clamp((mastered + 0.35·learning + 0.65·review) / max(8, 150×0.55), 0, 1) × 100`；
  - `reading 阅读`：精读检测平均得分率；
  - `wenyan 文言` / `shige 古诗` / `yuyong 基础运用`：由 `practice_attempts.detail_json` 按题目所属题组（`CATEGORY_OF_SET` 映射）归因统计正确率，**每日一练抽到的题也计入对应专项**；
  - `writing 写作`：`clamp((sucai.mastered + 0.3·sucai.tracked) / max(3, sucai.total×0.6) × 0.6 + 写作专项正确率×0.25 + min(0.15, 范文拆解次数×0.05), 0, 1) × 100`。
- **估分**（120 分制）：`composite = Σ(weight[k] × skillValue[k]) × (0.93 + 0.07×min(totalActiveDays/14, 1))`，`estimated = round(30 + 90×composite)`；完全没有任何学习记录时 `estimated = 0`。
  `scoreLabel` 阈值：`0→完成首次学习后生成`；`<60 基础待夯实`；`<78 稳中求进`；`<92 中档突破期`；`<102 冲刺重点高中段位`；`<110 高分冲刺段位`；否则 `顶尖水平`。
- `daily`（近 14 天序列）、`weakItems`（按 lapses 降序、stability 升序取 8）、`recentActivity`（14 条）、`readingHistory/practiceHistory`（各 8 条）、`totals`。
- `achievements`（10 个成就，`getAchievements` 定义条件）、`poems`（`poemCoverage`）、`stage`、`recommendations`（`getRecommendations` 生成 4 条，含一条按学段的引导卡）。

#### 5.5.10 统编必背篇目覆盖（poemCoverage）与知识点地图（getSyllabus）

- `syllabus-poems.json` 每篇 `{name, author, group(诗/词/曲/文), stage, keys[]}`；`poemItems()` 用 `keys` 在 `RECITE(kind='mingju')` 的 `source/title` 中做**子串匹配**关联背记卡。因此新增必背篇目要想起「已覆盖」，需同时有对应 mingju 卡或把名称写进已有卡的 `source/title`。
- `getSyllabus(uid, stage)`：按当前学段计算每个知识点的 `mastery(0–100)` 与 `status`：
  - 来源一：`sets[]` → 该题组累计正确率 × 置信度 `min(1, 题数/4)`；
  - 来源二：`reciteKinds[]` → `(mastered + 0.35×已追踪未掌握) / max(1, total×0.55)`；
  - 来源三：`readings[]` → 精读平均得分率；
  - 特例：`key === 'xz-shenti'` 且有过范文仿写 → `max(mastery, min(0.6, 次数×0.15))`；
  - `stages` 不含当前学段 → `active=false, status='excluded', mastery=0`；
  - `status`：`mastery≥80 → passed`，`>2 → learning`，否则 `todo`。
  - 返回 `modules[]`（含 points、模块掌握度）、`summary`（通关数/学习中/待开始、平均掌握度、poems 统计、nextPoints 3 个）、`poems`（含 details）、`howTo`。

#### 5.5.11 记忆实验室（getMemoryLab）

返回 `summary`（tracked/mastered/learning/review/dueNow/lapses/avgStability/avgDifficulty/avgRetention/bestHour/avgResponseMs/totalReviews）、`curves`（31 天：艾宾浩斯 vs FSRS vs 模拟复习 vs 个人平均）、`forecast`、`hours[24]`（按 `activity.hour` 统计正确率，找出个人效率最高时段）、`items`（最弱 80 条）、`algorithm`（公式与说明文案）。

#### 5.5.12 百日作战（getCampaign）

- `day = max(1, 100 − daysLeft)`；`phase = daysLeft>60 ? 1 : daysLeft>25 ? 2 : 3`。
- 三营（`foundation 习惯养成营` / `breakthrough 能力突破营` / `sprint 中考冲刺营`）各 3 个指标 + Boss 条件 + 徽章；`progress` 为指标完成率均值；`active` 标记当前营。
- 返回 `{day, daysLeft, phase, phases, totalProgress, activeToday, stage, stats}`。

#### 5.5.13 专注自习室与陪学宠物

`PET_STAGES`（4 形态）：

| index | 名称 | 所需经验 | 文案 |
| --- | --- | --- | --- |
| 0 | 小墨（幼崽） | 0 | 刚认识你，有点害羞 |
| 1 | 小墨（少年） | 60 | 开始每天等你了 |
| 2 | 小墨（书童） | 180 | 会帮你把书翻开 |
| 3 | 小墨（学长） | 420 | 说你已经是能自己安排的人了 |

- `getFocusState(uid)`：懒读 `pet` 行（无行则 xp=0）；按 xp 计算 `stageIndex`、`stage/stageTitle/caption`、`stages[]`（前端成长册用）、`nextAt/nextName/nextTitle/toNext`、`totalSessions/totalMinutes/lastFocusDate`；`todayMinutes/todaySessions` 由 `focus_sessions` 按**本地日期**聚合（`date(created_at,'localtime')=?`）；`weekMinutes/weekSessions` 取近 7 天；`suggest` = 每日时长 ≥30 ? 25 : 15。
- `recordFocus(uid, {minutes, mode, ref})`：
  - `minutes` 取整并 clamp 到 1–120；
  - 写 `focus_sessions`（`created_at` 存 UTC ISO）；
  - 宠物经验 `gained = max(2, round(minutes/5) + 2)`（25 分钟 → 7），UPSERT `pet`（累加 xp、次数、总分钟，更新 `last_focus_date`）；
  - `bumpDaily({xp: min(20, round(minutes/2)), minutes})`；`logActivity(kind='focus', durationMs=minutes×60000)`；
  - 返回 `{ok, minutes, petXp: gained, focus: getFocusState(uid)}`。
- 前端 `/api/focus` 的 `mode` 目前固定传 `'focus'`，`ref='pomodoro'`。

#### 5.5.14 飞花令

- 诗句池 = `feihua.json`（44 句） + 所有 `mingju` 卡的 `front`，用 `normPoem`（去空白与标点）去重。
- 候选令字 `FEIHUA_CHARS`（21 个），只保留池中 ≥3 句的字。
- `getFeihuaPool(uid, char)`：返回该字诗句、候选字、历史最佳分与累计接句数。
- `recordFeihua(uid, {char, score, lines, durationMs})`：XP = `min(25, lines×3 + min(10, round(score/2)))`。

#### 5.5.15 数据导出（exportUserData）

`GET /api/export` 返回 JSON 备份：`exportedAt, app:'zhongkao-100-chinese', version:1, user, prefs, daily, itemMemory, readingAttempts, practiceAttempts, essayAttempts, planTasks, feihuaSessions`。
> ⚠️ 现状**未包含** `focus_sessions`、`pet`、`activity`（见 §13 技术债）。

### 5.6 AI 服务（server/ai.js）

- 配置来源：`getLlmConfig()` → `licenseService.getLicenseStatus()`；只有授权有效时才带 `apiKey`（来自注册码内加密的 `k`），否则 `llmStream` 直接输出一条 `{error, code:'LICENSE_REQUIRED'}` 并结束。
- `llmBaseUrl()` 可用 `DEEPSEEK_BASE_URL` 覆盖；模型固定 `deepseek-chat`。
- 通用：`llmChat/llmJson/parseJsonLoose`（当前路由未直接用非流式，供扩展）；`testConnectionWithKey(key)`（激活注册码时验证 Key 可用性，30s 超时）、`testConnection()`（`/api/ai/test`）。
- 流式 `llmStream(res, messages, {maxTokens, temperature})`：
  - 响应头 `text/event-stream`，逐条 `data: {"delta":"..."}\n\n`；结束 `data: [DONE]\n\n`；错误 `data: {"error":"...","code":"LICENSE_REQUIRED"?}`。
  - 客户端断开时 `AbortController` 中止上游请求。
- 提示词（全部为初中版口径，中文）：
  - `systemAssistant(stageLabel)`：AI 助教系统提示，按 `小初衔接/初一/初二/初三` 切换学情描述与要求（不编造真题年份、先引导后给答案、结尾给 25 字内可执行建议等）。
  - `promptExplainQuestion(p)`：题目讲解，固定 5 段式输出（一眼看穿 / 回原文找依据 / 错项失分点 / 同类题方法模板 / 一句话带走）。
  - `promptExplainRecite(p)`：背记卡助记讲解（一眼记住 / 记忆钩子 / 考点与易错字 / 怎么用 / 一句话带走）。
  - `promptEssayReview(p)`：作文点评（总体评价含 40 分制估分并注明 50 分制换算 / 亮点 / 主要问题 / 升格示范 / 下一步）。
  - `promptReportAdvice(stats, prefs)`：基于真实学情数据的 7 天建议。
- 调用参数（见 `index.js`）：chat `maxTokens 1800 / temp 0.5`；explain question `1900 / 0.4`、recite `1600 / 0.55`、report `1800 / 0.5`；essay `2200 / 0.4`。所有入参在路由层用 `cap()` 截断，`cleanMessages` 限制最多 16 条、每条 3000 字。

### 5.7 系统注册码（server/license.js / licenseService.js）

- 格式：`GKL1.<base64url(iv)>.<base64url(ciphertext)>.<base64url(hmac)>`（4 段，与同系列高考版**完全通用**）。
- 算法：`SHARED_SECRET` 经 HMAC-SHA256 派生 `encKey('gk-license-v1:enc')` / `macKey('gk-license-v1:mac')`；AES-256-CBC/PKCS7 加密 payload，HMAC-SHA256（Encrypt-then-MAC）校验。
- payload：`{ v:1, k:DeepSeek API Key, e:到期日 YYYY-MM-DD, i:签发日, n:备注 }`。
- `encryptLicense()` 仅供本地测试/生成工具使用；正式注册码由项目作者的授权工具生成。
- 激活流程 `POST /api/license/activate`：清洗空格 → `decryptLicense` → `evaluateLicensePayload`（过期给出中文提示）→ `testConnectionWithKey(k)` 真实调一次 DeepSeek（失败返回 502 且**不落库**）→ 成功后写入 `settings`：`license_code, license_exp, license_plan, license_activated_at, llm_provider, llm_base_url, llm_model`。
- `getLicenseStatus()` 每次从 `settings.license_code` 解密并判断是否过期；`publicLicenseStatus()` 只暴露 `{active, reason, exp, expCn, daysLeft, plan, activatedAt}`，**不含 Key、注册码、备注**。
- 门禁 `requireLicense` 挂在 `/api/ai`：未激活/过期 → `403 { ok:false, code:'LICENSE_REQUIRED', error, contact, license }`；`/api/license`（查询）与 `/api/license/activate` 不受门禁影响。

### 5.8 API 一览

> 除 `AUTH_FREE` 外全部需要登录 Cookie；失败返回 `{error}`；`/api/ai/*` 另需有效注册码。

| 方法 | 路径 | 说明 / 关键入参、返回 |
| --- | --- | --- |
| GET | `/api/health` | 公开。内容计数与 `dailyCount`（冒烟与运维核对用） |
| POST | `/api/auth/register` | 公开。`{username,password,displayName?,stage}` → 建用户、发 Cookie、`{user}`；非法 400 |
| POST | `/api/auth/login` | 公开。`{username,password}` |
| POST | `/api/auth/logout` | 公开。删 token、清 Cookie |
| GET | `/api/auth/me` | 公开。`{user, defaultAccount(未登录时给出默认账号), stages[]}` |
| POST | `/api/account/password` | `{oldPassword,newPassword}`；成功后要求重新登录 |
| GET | `/api/settings` | 用户信息 + 全部偏好（数字已转 Number）+ 学段元数据 + `license` |
| PUT | `/api/settings` | 可改 `user_name, exam_date, daily_minutes(10–120), target_score(60–120), new_per_day(3–12), stage`；有改动会清空今起计划 |
| POST | `/api/reset` | 清空当前用户学习数据（`resetUserData`） |
| GET | `/api/export` | 下载 JSON 备份（`Content-Disposition` 附件） |
| GET | `/api/recite/meta` | `{kinds[10], total, stages[]}` |
| GET | `/api/recite` | 查询参数 `q,kind,status(new/due/learning/review/mastered),sort(default/weak/frequency/stage),scope(stage/poems/mingzhu),limit,offset`；返回 `{total, items, counts{all,new,due,...,byKind,byStage}, kinds, userStage}` |
| GET | `/api/recite/:id` | `{item(完整卡片含答案), memory, preview(四档预览), total}` |
| GET | `/api/study/queue` | `mode=mixed/review/new&limit=16&kind=`；返回 `{items:[{item,isNew,memory,preview}], counts}` |
| POST | `/api/recite/:id/review` | `{rating:1–4, responseMs}` → `{memory, preview, result, xpEarned, requeue, item}` |
| GET | `/api/today` | 今日四环、摘要、推荐、`focus` 等（§5.5.4） |
| GET | `/api/stats` | 学情画像（§5.5.9），按 `req.stage` 权重计算 |
| GET | `/api/memory` | 记忆实验室（§5.5.11） |
| GET | `/api/campaign` | 百日作战（§5.5.12） |
| GET | `/api/syllabus` | 知识点地图（§5.5.10），按当前学段过滤 |
| GET | `/api/methods` | `methods.json` 全部 + `stage` 元数据 |
| GET | `/api/mindset` | `mindset.json` 全部 + `stage` 元数据 |
| GET | `/api/focus` | `{pet{...}, todayMinutes, todaySessions, weekMinutes, weekSessions, suggest}` |
| POST | `/api/focus` | `{minutes:1–120, mode?, ref?}` → `{ok, minutes, petXp, focus}`；范围外 400 |
| GET | `/api/plan` | 7 天计划（读时自动 `ensurePlan` + 同步今日完成状态） |
| POST | `/api/plan/regenerate` | 强制重建今起 7 天计划 |
| PUT | `/api/plan/tasks/:id` | `{done:boolean}` 勾选/取消 |
| GET | `/api/readings` | `{readings[], total}` |
| GET | `/api/readings/:id` | 文章详情（题目不含答案）+ 历史 |
| POST | `/api/readings/:id/submit` | `{answers:[下标…], durationMs}` → `{score,total,detail,xpEarned}` |
| GET | `/api/playbooks` | 列表（含 `forStage/ownerStage/ownerLabel/isCommon`） |
| GET | `/api/playbooks/:id` | `?view=1` 记一次浏览；返回详情 + `drillCount/hasSet/forStage/...` |
| GET | `/api/practice/sets` | 15 个题组 + 学段 |
| GET | `/api/practice/sets/:id` | 题组题目（`publicQuestion`，防泄题）；跨学段专属 404 |
| POST | `/api/practice/sets/:id/submit` | `{answers:{qid:{choice|text|self}}, questionIds?, durationMs}` → `{score,total,accuracy,detail,xpEarned}` |
| GET | `/api/essays` | `{prompts, samples}` |
| GET | `/api/essays/samples/:id` | `{sample, prompt, attempts}` |
| POST | `/api/essays/samples/:id/attempt` | `{content}` → `{ok, words, xpEarned}` |
| GET | `/api/feihua/pool` | `?char=月` → `{char, chars, lines[], best, totalLines, sessions}` |
| POST | `/api/feihua/record` | `{char, score, lines, durationMs}` → `{ok, xpEarned}` |
| GET | `/api/license` | `{license, contact, message}` |
| POST | `/api/license/activate` | `{code}` → 校验并真实连一次 DeepSeek；成功 `{ok, message, license, test}` |
| POST | `/api/ai/chat` | `{messages:[{role,content}…]}` → SSE；结尾 `[DONE]` |
| POST | `/api/ai/explain` | `{kind:'question'|'recite'|'report', …}` → SSE；question 需 `stem`，recite 需 `itemId` |
| POST | `/api/ai/essay` | `{essay(≥60 字), promptText?}` → SSE |
| POST | `/api/ai/test` | 用当前授权测试 DeepSeek 连通性 → `{ok, reply, latencyMs, model}` |
| GET | `/*`（非 `/api`） | 返回 `dist/index.html`（SPA 回退） |

SSE 数据帧示例：

```
data: {"delta":"这道题考的是"}
data: {"error":"大模型接口返回 401：...","code":"LICENSE_REQUIRED"}
data: [DONE]
```

---

## 6. 前端详解

### 6.1 入口、路由与布局（src/main.tsx、src/App.tsx）

- `main.tsx`：`ReactDOM.createRoot` + `<BrowserRouter>`；样式按 `styles.css → styles-extra.css → styles-zh.css` 顺序引入（**后引入覆盖前者**，中考主题集中在 `styles-zh.css`）。
- `App.tsx` 结构：
  - `ToastProvider → AuthProvider → Gated + LicenseRequiredModal`。
  - `Gated`：`loading` 显示启动页；未登录只渲染 `/login`（其余重定向）；已登录渲染 `Layout` + 全部路由。
  - `Layout`：左侧固定侧栏（品牌区 → 分组导航 → 倒计时卡）、移动端顶栏（`max-width:960px` 显示）、底部 5 项导航（`max-width:960px` 显示）、**右下角悬浮陪学宠物**（`NavLink.pet-fab`，除 `/focus` 外所有页面显示；显示小墨当前形态、绿点、当日专注分钟徽章；数据来自 `/api/today` 的 `focus`）。
  - 侧栏摘要（`summary`）由 `Layout` 拉 `/api/today` 得到，路由切换与 `shell:refresh` 事件时刷新。

导航分组（`NAV_*` 常量）：

| 分组 | 入口与路由 |
| --- | --- |
| 学习闭环 | 今日学习 `/`、知识点地图 `/syllabus`、背诵馆 `/recite`、记忆实验室 `/memory`、学习计划 `/plan`、百日作战 `/campaign` |
| 习惯与状态 | 学习方法 `/method`、专注自习室 `/focus`、心态加油站 `/mind` |
| 输入与输出 | 每日精读 `/reading`、题型攻略 `/playbook`、作文工坊 `/essay`、每日一练 `/practice`、AI 助学 `/tutor` |
| 轻松一下 | 飞花令 `/feihua` |
| 反馈与设置 | 学情报告 `/report`、设置 `/settings` |

完整路由表：

| 路由 | 页面组件 | 数据来源 / 主要接口 |
| --- | --- | --- |
| `/login` | `LoginPage`（已登录重定向 `/`） | POST `/api/auth/login|register`、GET `/api/auth/me`（默认账号与学段列表） |
| `/` | `TodayPage` | GET `/api/today` |
| `/syllabus` | `SyllabusPage` | GET `/api/syllabus` |
| `/recite` | `RecitePage` | GET `/api/recite?...`（分页、类型、状态、排序） |
| `/recite/:id` | `ReciteDetailPage` | GET `/api/recite/:id` |
| `/study` | `StudyPage`（`?mode=mixed/review/new`） | GET `/api/study/queue`、POST `/api/recite/:id/review` |
| `/memory` | `MemoryPage` | GET `/api/memory` |
| `/plan` | `PlanPage` | GET `/api/plan`、POST `/api/plan/regenerate`、PUT `/api/plan/tasks/:id` |
| `/campaign` | `CampaignPage` | GET `/api/campaign` |
| `/method` | `MethodPage` | GET `/api/methods` |
| `/focus` | `FocusPage` | GET/POST `/api/focus` |
| `/mind` | `MindPage` | GET `/api/mindset` |
| `/reading` | `ReadingListPage` | GET `/api/readings` |
| `/reading/:id` | `ReadingPage` | GET `/api/readings/:id`、POST `/api/readings/:id/submit`；支持中文语音朗读（`speakText`） |
| `/playbook` | `PlaybookPage` | GET `/api/playbooks`（按 `forStage` 分组展示） |
| `/playbook/:id` | `PlaybookDetailPage` | GET `/api/playbooks/:id?view=1` |
| `/essay` | `EssayPage` | GET `/api/essays` |
| `/essay/:id` | `EssayDetailPage` | GET `/api/essays/samples/:id`、POST `/api/essays/samples/:id/attempt` |
| `/practice` | `PracticePage` | GET `/api/practice/sets`（`forStage` 过滤；其他学段可折叠查看但跨学段会被 404 拦截） |
| `/practice/:id` | `PracticePlayPage` | GET `/api/practice/sets/:id`、POST `.../submit`；逐题作答、自评简答、AI 讲解入口 |
| `/tutor` | `TutorPage` | GET `/api/settings`（注册码状态）、SSE `/api/ai/chat`、`/api/ai/explain`、`/api/ai/essay` |
| `/feihua` | `FeihuaPage` | GET `/api/feihua/pool?char=`、POST `/api/feihua/record` |
| `/report` | `ReportPage` | GET `/api/stats`（六维雷达/柱图、14 天趋势、薄弱条目、推荐、「家长视角」卡片） |
| `/settings` | `SettingsPage` | GET/PUT `/api/settings`、POST `/api/account/password`、`/api/license/activate`、`/api/reset`、`/api/plan/regenerate`、GET `/api/health`、`/api/export` |
| `*` | 404 提示卡片 | — |

### 6.2 全局状态与工具（src/api.ts、src/auth.tsx、src/license.ts）

- `api.ts`：
  - `apiGet/apiPost/apiPut`：同源 `fetch`，非 2xx 时尝试解析 `{error}` 作为错误消息并抛出；401 → 派发 `auth:unauthorized`（`/api/auth/*` 除外）；403 且 `code==='LICENSE_REQUIRED'` → 派发 `license:required`。
  - `apiStream(path, body, {onDelta,onDone,onError}, signal?)`：SSE 读取（同 `llmStream` 帧格式），返回完整文本。
  - `fmtMinutes`、`todayLabel`、`greeting`、`pct`、`refreshShell()`、`speakText()/stopSpeak()`（浏览器 `speechSynthesis` 中文朗读，精读页与背诵学习页在用）、`tokenize/lcsLength/sentenceAccuracy/fmtClock/shuffle`（高考版遗留工具函数，当前语文页面未使用，可清理）。
- `auth.tsx`：`AuthProvider` 启动拉 `/api/auth/me`；`user` 变化时改 `document.title`（`百日逆袭 · 中考语文（学段）`）；监听 `auth:unauthorized` 清空用户；对外提供 `user, loading, refresh, setUser, logout, stage, stageLabel`。
- `license.ts`：联系人文案常量（与 `server/license.js` 保持一致）。

### 6.3 学段元数据（src/stages.ts）

`StageId = 'chu'|'g1'|'g2'|'g3'`；`STAGE_LIST`（4 项）字段：`id,label,full,grade,minutes,registerSub,structure[{name,score,note}],structureShort,features[],examTip,reciteNote,writingNote,cognitive,mind,focuses[],weights{}`。`stageInfo(id)` 找不到时回退 `g3`（`STAGE_LIST[3]`）。

使用位置：`LoginPage`（注册选学段）、`SettingsPage`（学段切换卡与结构表）、`auth.tsx`（标题与 `stageLabel`）。

> 与服务端 `server/stages.js` 的 `STAGE_META` 是两份数据：**结构/文案以 `src/stages.ts` 为准展示，权重/组卷/建议时长以 `server/stages.js` 为准计算**。改任一项时请两处同时改，并核对 `/api/settings` 返回的 `stageInfo`。

### 6.4 页面清单（src/pages/，共 24 个）

| 文件 | 职责与要点 |
| --- | --- |
| `LoginPage.tsx` | 登录/注册切换；注册时 4 学段卡片选择（显示结构摘要、认知特点、建议时长）；默认账号一键填入 |
| `TodayPage.tsx` | 首页：Hero（问候、学段结构、五枚 pill、CTA）、四环列表、7 天复习负载柱图（recharts）、快捷入口 4 个、习惯入口 3 个（方法/专注/心态）、今日一条卡（ReciteArt 图景）、最该复习、学习节律、今日推荐精读；`KIND_NAME` 硬编码 10 类中文名 |
| `RecitePage.tsx` | 背诵馆：10 类 Tab、状态筛选、搜索、排序、分页；支持 `?kind=` 深链 |
| `ReciteDetailPage.tsx` | 单卡详情：图景、四钩子（画面/故事/口诀/考点）、易错字、四档间隔预览、AI 助记讲解入口 |
| `StudyPage.tsx` | 学习训练：队列（mixed/review/new），先回忆→显示答案→四档评分（预览下次间隔）→完成页；显示今日新背目标与剩余 |
| `MemoryPage.tsx` | 记忆实验室：记忆曲线对比（31 天）、未来负载、24 小时效率分布、最弱条目、算法公式说明 |
| `PlanPage.tsx` | 7 天计划：今日任务勾选、周视图、重新生成、统计摘要 |
| `CampaignPage.tsx` | 百日作战：三营进度、指标、Boss/徽章、当前营高亮 |
| `MethodPage.tsx` | 学习方法（三标签：学习原理/方法库/每周节奏）+ 当前学段方案；纯静态内容（`/api/methods`） |
| `FocusPage.tsx` | 专注自习室：番茄钟（15/25/40 分钟，圆环进度、结束提示音 WebAudio、小憩 5 分钟），宠物「小墨」气泡与经验条，成长册 4 形态路线，分心对策；不足 1 分钟不可记录；状态保存在组件内（无跨页持久计时） |
| `MindPage.tsx` | 心态加油站：每日金句、8 张情绪卡（换个想法 / 三件事 / 记住这句）、常见困惑折叠 |
| `ReadingListPage.tsx` | 精读列表：分类、时长、做过次数与最高分 |
| `ReadingPage.tsx` | 精读详情：导读、背景、原文、译文、注释、赏析、检测题（提交后出解析）、思辨题、语音朗读 |
| `PlaybookPage.tsx` | 题型攻略列表：通用 + 学段专属，按 `forStage` 分组；未解锁的学段攻略折叠提示 |
| `PlaybookDetailPage.tsx` | 攻略详情：出题规律、能力点、答题模板、易错点、口诀、随堂例题、关联专项入口 |
| `EssayPage.tsx` | 作文工坊：5 个题面（审题方向/结构/素材/避坑）+ 3 篇范文列表与仿写次数 |
| `EssayDetailPage.tsx` | 范文详情：逐段拆解、亮点点评、结构表、仿写提交（字数统计）、AI 点评入口 |
| `PracticePage.tsx` | 每日一练与专项入口：显示当前学段结构、6 题学段组合、专项列表（`forStage` 过滤）、其他学段折叠区 |
| `PracticePlayPage.tsx` | 答题页：计时、逐题作答（选择/填空/简答自评）、提交判分、逐题解析与模板、AI 讲解弹窗 |
| `TutorPage.tsx` | AI 助学：对话 / 讲解 / 作文点评等场景，SSE 流式渲染（`Markdown.tsx`），未授权时引导激活 |
| `FeihuaPage.tsx` | 飞花令小游戏：选令字、输入诗句校验（去标点比对）、计分与上报 |
| `ReportPage.tsx` | 学情报告：六维能力（积累/阅读/文言/古诗/基础运用/写作）、估分、14 天趋势、专项正确率、薄弱条目、推荐、成就、**家长视角**（四行过程指标 + 建议） |
| `SettingsPage.tsx` | 设置：学段切换（含结构表、认知与心理提示）、称呼/考试日期/每日时长/目标分/新背量、注册码激活、改密、导出、重置、服务状态（`/api/health`） |

> `TodayPage.tsx` 是一级入口，改 `/api/today` 返回结构时务必同步它；`Layout` 也依赖 `summary` 与 `focus` 字段。

### 6.5 通用组件（src/components/）

| 组件 | 说明 |
| --- | --- |
| `ui.tsx` | `Stars`、`Ring`（环形进度）、`StatusDot`、`Badge`（tone: neutral/green/amber/red/violet/blue/ink/coral）、`Loading`、`Empty`、`Modal`（Esc 关闭）、`ToastProvider/useToast`、`Bar`、`PageHead`、`StateBadge` |
| `ReciteArt.tsx` | 原创 SVG 图景：`ART_SCENES` 22 个场景（`moon-river, great-river, frontier, mountain, pavilion, rain-bamboo, plum-snow, autumn-window, boat-night, sword-wine, lantern, crane-cloud, spring-garden, starry-sea, scroll, battle, pastoral, palace, snow-river, school, courtyard, brook`）；props：`scene, palette[bg, accent, light], caption, glyph, compact, rounded, showCaption`。用 `useId()` 生成渐变/滤镜 id，避免多实例冲突；随机元素用 `seeded()` 保证稳定。**新增场景**：在 `ART_SCENES` 加名字，并在 `renderScene` 的 `switch/case` 中实现 640×400 画布。 |
| `PomodoroClock.tsx` | 番茄钟 SVG：props `totalSec, leftSec, state(idle/running/paused/done/break), size`；进度环 `strokeDashoffset` 随剩余时间变化；表情随 state 切换；CSS 动画在 `styles-zh.css`（`.pomo-*`） |
| `FocusPet.tsx` | 宠物「小墨」SVG：props `stageIndex(0–3), mood(idle/focus/pause/celebrate), size`；4 形态叠加特征（0 幼崽、1 加星星徽章、2 加圆眼镜+摊开的书、3 加红围巾+毛笔）；动画类 `pet-bob/pet-eye/pet-leaf/pet-arm/pet-zzz/pet-spark` 在 `styles-zh.css` |
| `AiExplainModal.tsx` | 题目/背记 AI 讲解弹窗：调用 `apiStream('/api/ai/explain', …)`，流式 Markdown 展示，处理未授权错误 |
| `LicenseRequiredModal.tsx` | 监听 `license:required`，展示授权说明与联系人 |
| `Markdown.tsx` | 轻量 Markdown → React 节点（标题/列表/引用/代码/加粗/分隔线），供 AI 输出使用 |

### 6.6 样式体系

- 三个 CSS 文件按顺序加载，后加载覆盖前者：
  1. `styles.css`（1149 行）：CSS 变量基础、布局（`.shell/.sidebar/.main/.main-inner/.mobile-top/.bottom-nav`）、通用组件、大量历史响应式规则；
  2. `styles-extra.css`（549 行）：AI 助学/注册码/高考版小游戏遗留样式；
  3. `styles-zh.css`（739 行）：中考主题（暖白 + 珊瑚橙 + 青绿，更高圆角与行距）、`.login-stage*`、`.sy-stage-*`、`.chip-*`、`.focus-stage/.focus-*`、`.pomo-*`、`.pet-*`、`.pet-fab`、移动端微调。
- 关键布局尺寸：侧栏宽 238px（`position:fixed`）；`.main { margin-left:238px; padding:28px 34px 60px }`；`.main-inner { max-width:1140px }`；`<=960px` 隐藏侧栏，显示 `.mobile-top` 与 `.bottom-nav`（底栏约 56–60px 高，`.main` 底部留出 `calc(86px + env(safe-area-inset-bottom))`）。
- 响应式断点：`1100px / 960px / 860px（登录页）/ 720px（登录学段网格）/ 680px / 620px / 380px`。
- 主题色变量（`:root` 定义于 `styles.css`，`styles-zh.css` 覆盖部分）：`--coral/-dark/-soft`、`--teal/-soft`、`--violet/-soft`、`--green/-soft`、`--amber/-soft`、`--red/-soft`、`--blue/-soft`、`--surface/-2/-3`、`--ink/-2`、`--line/-strong`、`--serif`（中文宋体栈）。
- 新增页面样式建议：类名前缀用页面缩写（如 `focus-`、`pet-`），直接追加到 `styles-zh.css` 末尾并写对应 `@media`，不要改动 `styles.css` 里的通用规则以免影响历史页面。
- 悬浮宠物 `.pet-fab`：`position:fixed; right:22px; bottom:24px; 64×64 圆形`；`<=960px` 改为 `right:14px; bottom:calc(78px + env(safe-area-inset-bottom)); 56×56`（位于底部导航之上）。

---

## 7. 内容资产规范（data/*.json）

> 所有内容文件都是 UTF-8 JSON，**启动时加载一次**；改完重启服务并跑 `npm run smoke` 校验。

### 7.1 背记卡 `recite-*.json`（数组，当前 10 文件 150 张）

文件命名：`recite-<kind>[-x].json`，全部被 `readJsonGroup('recite-')` 合并，所以**文件名只需以 `recite-` 开头**。当前分布：

| kind | 中文 | 数量 | chu | g1 | g2 | g3 |
| --- | --- | --- | --- | --- | --- | --- |
| `mingju` | 必背古诗文 | 51 | 11 | 12 | 13 | 15 |
| `shici` | 文言实词 | 12 | 0 | 0 | 9 | 3 |
| `xuci` | 文言虚词 | 8 | 0 | 3 | 4 | 1 |
| `wenxue` | 文学常识 | 12 | 2 | 3 | 2 | 5 |
| `changshi` | 文化常识 | 8 | 0 | 2 | 1 | 5 |
| `mingzhu` | 名著阅读 | 13 | 1 | 2 | 6 | 4 |
| `chengyu` | 易错成语 | 13 | 3 | 0 | 4 | 6 |
| `ziyin` | 字音字形 | 13 | 3 | 5 | 4 | 1 |
| `yuyong` | 语病标点 | 10 | 2 | 2 | 4 | 2 |
| `sucai` | 作文素材 | 10 | 3 | 2 | 3 | 2 |
| 合计 | | 150 | 25 | 31 | 50 | 44 |

字段：

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `id` | ✔ | 全局唯一（与其它类型卡也不重名）；建议前缀 `mj-`（名句）、`zy-`（字音）、`cy-`（成语）、`wx-`（文学）、`yy-`（语用）、`sc-`（素材）、`mz-`（名著） |
| `kind` | ✔ | 上述 10 个枚举之一；未知值不会被任何 Tab 统计到 |
| `stage` | ✔ | `chu/g1/g2/g3`，决定投放顺序与学段统计 |
| `title` | ✔ | 卡片标题（如 `《观沧海》· 日月之行`） |
| `source` | ✔ | 出处/所属（用于搜索、飞花令来源、必背篇目 `keys` 匹配） |
| `front` | ✔ | 正面核心内容（要记的原文/词/对象） |
| `prompt` | ✔ | 提问/挖空提示 |
| `answer` | ✔ | 答案（可以是整句或要点） |
| `zh` | ✔ | 白话释义 |
| `core` | ✔ | 一句话记忆核心（≤30 字为佳） |
| `scene` | ✔ | `ReciteArt` 场景名（22 选 1，见 §6.5） |
| `palette` | ✔ | 3 个 `#RRGGBB`：`[背景深色, 主色, 亮色/文字色]` |
| `caption` | ✔ | 画面下方一句文案 |
| `hooks` | ✔ | `{image, story, rhyme, exam}`：画面钩子 / 故事或字源 / 口诀 / 考点与易错字 |
| `traps` | ✔ | 易错点字符串数组（详情页展示） |
| `tags` | ✔ | 标签数组（如 `["七上","小初衔接","默写高频"]`），参与搜索 |
| `frequency` | 建议 | 考频 1–5（同 kind 内排序、推荐、知识点权重参考） |

### 7.2 每日精读 `readings-a.json`、`readings-b.json`（数组，共 8 篇）

| 字段 | 说明 |
| --- | --- |
| `id` | 唯一，如 `read-chun`（路由 `/reading/:id`） |
| `category` / `title` / `author` / `subtitle` / `minutes`（建议阅读分钟）/ `tags[]` | 列表与头部展示 |
| `lead`（导读）/ `background`（背景）/ `body`（原文，支持换行）/ `translation`（译文）/ `notes`（注释）/ `appreciation`（赏析）/ `quote`（金句） | 正文区 |
| `quiz[]` | 检测题：`{q, options[], answer(0-based 下标), explain}`。**接口只下发 `q/options`**，提交后返回答案与解析 |
| `discuss` | 思辨/讨论题（文本或数组，前端按实际类型渲染） |
| `palette` / `scene` | 列表与详情插图（ReciteArt） |

新增文件也可，但 `db.js` 只合并 `readings-a.json` 与 `readings-b.json` 两个固定名（要加第三个文件需改 `db.js` 第 36 行）。

### 7.3 题型攻略 `playbooks.json`（6 通用）+ `playbooks-extra.json`（4 通用）+ `playbooks-stage.json`（4 学段专属）

字段：`id`（唯一，通常与题组同名）、`order`（排序）、`section`（栏目）、`title`、`badge`、`genre`、`summary`、`examPattern`、`abilities[]`、`templates[]`（答题模板）、`pitfalls[]`（易错）、`mnemonic`（口诀）、`miniDrill`（随堂例题）；可选 `stages:['all']` 或 `['g1']`（**省略等于 `all`**）；`plain`（一句话人话解读，学段专属四个有）。

当前清单：

- 通用 10 个：`pb-ziyin`(字音字形)、`pb-jishi`(记叙文)、`pb-wenyan`(文言文)、`pb-moju`(名句默写)、`pb-gushi`(古诗鉴赏)、`pb-zuowen-shenge`(作文升格)、`pb-shuoming`(说明文)、`pb-yilun`(议论文)、`pb-mingzhu`(名著阅读)、`pb-bingju`(病句标点)
- 学段专属 4 个：`pb-xiaochu-yuwen`[chu]、`pb-g1-yuwen`[g1]、`pb-g2-yuwen`[g2]、`pb-g3-yuwen`[g3]

### 7.4 题组与题库 `practice.json` / `practice-extra.json` / `practice-stage.json`

每个文件结构：`{ "sets":[{id,title,desc}], "questions":[...] }`。当前 **15 个题组全部声明在 `practice.json`**，`practice-extra.json` 与 `practice-stage.json` 的 `sets` 为空数组（只补题目）。

题组（`sets`）：

| id | 说明 | 归属 |
| --- | --- | --- |
| `set-daily` | 每日一练（不存题，运行时由 buckets 组卷；也可放兜底题） | 通用 |
| `pb-ziyin` `pb-jishi` `pb-wenyan` `pb-moju` `pb-gushi` `pb-shuoming` `pb-yilun` `pb-mingzhu` `pb-bingju` `pb-xiezuo` | 各专项 | 通用 |
| `pb-xiaochu` | 小初衔接专项 | 仅 `chu` |
| `pb-g1` | 初一同步专项 | 仅 `g1` |
| `pb-g2` | 初二同步专项 | 仅 `g2` |
| `pb-g3` | 初三冲刺专项 | 仅 `g3` |

题目（`questions`，共 49：选择 23 / 填空 7 / 简答 19）：

| 字段 | 说明 |
| --- | --- |
| `id` | 唯一（如 `q-zy-3`、`q-wenyan-1`） |
| `sets[]` | 所属题组数组（可多组；决定出现在哪些专项、以及正确率归因到哪个维度，映射见 `engine.js` 的 `CATEGORY_OF_SET`） |
| `section` | 大题名（展示用，如 `名篇名句默写`） |
| `type` | `choice` / `fill` / `short` |
| `difficulty` | 1–5 |
| `tags[]` | 考点标签 |
| `template` | 对应答题模板名（展示、AI 讲解入参） |
| `stem` | 题干/材料 |
| `options[]` | 仅 `choice`：选项文本数组 |
| `answer` | 仅 `choice`：正确选项 0-based 下标 |
| `answerText` | `fill` 的标准答案；`short` 的参考答案（会下发给前端自评） |
| `accept[]` | 仅 `fill`：可选同义答案（判分时与 `answerText` 一起比较） |
| `explain` | 解析（提交后返回） |

判分与防泄题见 §5.5.6。新增题组若要专属某学段，还需改 `server/stages.js` 的 `EXCLUSIVE_SETS`（以及 `buckets` 若希望出现在每日一练）。

### 7.5 知识点地图 `syllabus.json`

```
{
  "howTo": ["…", "…", "…", "…"],          // 4 条使用说明（字符串）
  "modules": [{ "id":"…", "name":"…", "en":"…", "desc":"…" }],   // 6 个模块
  "points": [{ "id","key","module","name","plain","frequency","difficulty","sets":[],"playbooks":[],"stages":[] }]  // 34 个
}
```

- 当前 6 个模块：`m-jichu` 积累与运用、`m-xiandai` 现代文阅读、`m-wenyan` 文言文阅读、`m-gushi` 古诗词与默写、`m-mingzhu` 名著阅读、`m-xiezuo` 写作。
- `module` 对应 `modules[].id`；`plain` 是给初中生看的一句「人话解读」；`frequency` 考频（推荐排序用）；`stages` 为适用学段数组（缺省视为 `all`；当前分布：`all` 25 个、`g3` 4 个、`g2+g3` 2 个、`chu`/`g1`/`g2` 各 1 个）。
- 掌握度来源（`getSyllabus`）：
  - `sets[]`：该题组累计正确率 × 置信度 `min(1, 题数/4)` —— **当前 34 个知识点都有 `sets` 与 `playbooks`，这是目前掌握度的主要来源**；
  - `reciteKinds[]`（按背记类别掌握度）与 `readings`（布尔：读过任意精读即生效）是代码已支持的字段，**当前数据未使用**，新增知识点时可选用；
  - `key === 'xz-shenti'` 的写作特例（范文仿写次数，最高 0.6）。
  - `playbooks[]` 目前仅作展示/跳转字段。

### 7.6 统编必背篇目 `syllabus-poems.json`（110 篇）

数组项：`{name, author, group, stage, keys[]}`；`group` 取 `诗(60)/词(19)/曲(3)/文(28)`；`keys` 用于在 `mingju` 卡的 `source/title` 中匹配（缺省用 `name`）。覆盖统计逻辑见 §5.5.10。

### 7.7 作文 `essays.json`

- `prompts[]`（5）：`id, year, paper, title, material, requirement, keyPoints[], directions[], pitfalls[], structures[], materials[]`。
- `samples[]`（3）：`id, title, promptRef(对应 prompt.id), promptLabel, theme, score, structure, essay(正文，段间换行), highlights[], comment, learn[]`。

### 7.8 飞花令 `feihua.json`（44 句）

数组项 `{ text, source }`；`text` 需含候选令字（否则不会出现在该令字池中）。池子还会自动并入 `mingju.front`。

### 7.9 学法与心态 `methods.json` / `mindset.json`

- `methods.json`：`principles[{title,desc,why,how}]`（5）、`methods[{id,name,tag,stage,minutes,why,steps[],example,tip}]`（9）、`weekly[{day,task,minutes}]`（7）、`stagePlans{chu,g1,g2,g3}`。
- `mindset.json`：`cards[{id,title,scene,think,do,note}]`（8，`do` 为 1–3 个动作）、`talks[{q,a}]`（6）、`quotes[]`（6 条金句字符串）。

### 7.10 内容新增检查清单

1. JSON 语法正确（可用 `node -e "JSON.parse(require('fs').readFileSync('data/xxx.json','utf8'))"` 或编辑器的 JSON 校验）。
2. `id` 全局不重复；`kind/stage/type/scene` 取值合法。
3. 重启服务 → 看 `/api/health` 计数是否符合预期 → `npm run smoke` 全绿。
4. 页面走查：新增背记卡看背诵馆筛选/详情/学习队列；新增题目看题组列表与提交判分；新增学段攻略看列表是否对其它学段隐藏。

---

## 8. 关键业务规则与算法汇总（速查）

| 主题 | 规则 |
| --- | --- |
| 学段投放 | `orderedForStage`：只投 `stageRank ≤ 当前`，当前学段优先 |
| 每日新背量 | 基数 `new_per_day(3–12)`，受到期量、近期正确率、时长调整，最终 3–12 |
| 记忆调度 | FSRS 风格；评分 1 → 10 分钟后重来；其余按 90% 保持率算间隔；S 与 D 按上节公式更新 |
| 等级 | `level = floor(sqrt(xp/50)) + 1`；升级所需 `50·level²` |
| XP 来源 | 背新 12/6、复习 7/2、精读 `12+得分×5`、练习 `8+得分×4`、范文仿写 10、计划勾选 3、飞花令 `min(25, 句数×3+min(10, 分数/2))`、专注 `min(20, round(分钟/2))` |
| 宠物经验 | 每次 `max(2, round(分钟/5)+2)`；形态阈值 0 / 60 / 180 / 420 |
| 每日一练 | 6 题；按学段 buckets 组卷；同天同学段固定；`seed` 由日期决定 |
| 估分 | 120 分制：`30 + 90 × Σ(w×skill) × 活跃系数`；无记录为 0 |
| 六维名称 | 积累 / 阅读 / 文言 / 古诗 / 基础运用 / 写作（对应 key：accum/reading/wenyan/shige/yuyong/writing） |
| 连续天数 | 今天没学则从昨天往前数；用于画像活跃系数与成就 |
| 学段隔离 | 新背队列按学段过滤；学段专属攻略/题组跨学段不可见/404；设置/注册非法学段 400 |
| 防泄题 | 选择题答案、填空题答案、精读题答案**不经 GET 下发**；仅在提交后的 `detail` 中返回 |
| 时区 | `daily.date`、`todayStr()`、专注统计均按服务器本地日期；`focus_sessions.created_at` 存 UTC，用 SQLite `localtime` 换算 |

---

## 9. 测试与验证

### 9.1 冒烟测试 `scripts/smoke.mjs`

- 独立子进程 `node --no-warnings server/index.js`，环境变量 `PORT=SMOKE_PORT||8795`、`HOST=127.0.0.1`、`APP_DB_PATH=<tmp>/zhongkao-smoke-<ts>.db`；结束后 `kill` 子进程并删除临时库（含 -wal/-shm）。
- 等待 `/api/health` 最多 15 秒（60×250ms）。
- 自带 cookie 容器的小客户端 `client()`，基于 `fetch` + `set-cookie`。
- **判分测试从 `data/practice*.json` 读取标准答案**（`answerKey`），不依赖接口返回答案，也不依赖当天轮换到的题型——这是 2026-12-31 修过的关键点，新增判分断言请沿用 `answerKey`。
- 49 项断言分组计数：

| 分组 | 项数 | 覆盖点 |
| --- | --- | --- |
| 内容资产 | 9 | 背记卡/精读/攻略/知识点/必背/6 题/学法/心态下限 + 4 学段 |
| 鉴权 | 3 | 默认账号登录、默认学段 g3、错密码 400 |
| 今日四环 | 5 | `/api/today` 可用、4 环、今日一练 6 题、学段结构、专注状态 |
| 背记与学段投放 | 10 | 10 类卡、名著、小初卡片 ≥20、新背队列、评分、注册小初账号、队列隔离、攻略隔离、跨学段专项 404、非法学段 400 |
| 练习与判分 | 3 | 每日 6 题、提交成功、按题库答案满分 6/6 |
| 精读/作文/攻略/地图 | 8 | 列表、详情含题、不泄答案、判分 3/3、范文 ≥3、记叙文模板、知识点地图、掌握度由真实记录计算 |
| 习惯与心态 | 6 | 专注记录、宠物经验、宠物 4 阶段路线、学法含学段方案、心态卡、飞花令 |
| 数据闭环 | 5 | 画像 6 维、名称含基础运用、估分 ≤120、计划今日任务 ≥3、导出需登录 401 |

新增断言：在对应分组里用 `expect('描述', 条件, 失败详情)`；需要新账号时注意冒烟后半段当前登录的是「小初衔接」新账号（`smoke_chu_*`），与前半段的 `student` 不同——若断言依赖初三数据，请先切回 `student` 账号。

### 9.2 手动回归清单（改 UI 后建议走一遍）

- 桌面 1440×900 与手机 390×844：登录页（四学段卡片）、首页（Hero/四环/负载图/悬浮小墨在右下角）、/focus（番茄钟、宠物、成长册；开始/暂停/重置/小憩/提前结束记录）、/recite、/recite/:id、/study（评分四档）、/practice/set-daily（6 题、提交、解析）、/practice 专项、/reading、/report（六维 + 家长视角）、/settings（学段切换后回首页看结构变化）。
- 未登录访问任意页面 → 回登录页；登出后导出链接 → 401 JSON。
- 浏览器控制台无报错；`agent-browser errors` 为空（如用 CLI 自动化）。

---

## 10. 构建、发布与远端仓库

### 10.1 构建

```powershell
npm run typecheck
npm run build          # → dist/index.html + dist/assets/index-<hash>.{js,css}
npm run smoke
```

- `dist/` 被 `.gitignore` 忽略，**不提交进源码仓库**；便携发布包内包含 `dist/`。
- `vite.config.ts`：`build.outDir='dist'`、`chunkSizeWarningLimit=1500`（单包约 870KB，未做分包，属已知现状）。

### 10.2 便携运行版打包（当前流程）

```powershell
# 1) 准备暂存目录（示例路径在 %TEMP%\zk-portable），放入：
#    dist/  server/  scripts/  data/*.json（不要 app.db）  README.md  LICENSE
#    package.json（仅保留 "type":"module" 与 dependencies: { "express": "^4.21.2" }）
#    INSTALL.md  启动百日逆袭.bat
# 2) 在暂存目录执行 npm install --omit=dev --no-audit --no-fund（只装 express 及其依赖，约 1.4MB）
# 3) 压缩：Compress-Archive -Path <stage>\* -DestinationPath BainianNixi-Zhongkao-Chinese-v1.0.0-Portable.zip
# 4) Get-FileHash -Algorithm SHA256 → SHA256SUMS.txt（格式：<hash>  <文件名>，两个空格）
```

- `启动百日逆袭.bat`：`chcp 65001` → 检查 `node` 是否存在 → 用 PowerShell 延迟 2 秒打开 `http://127.0.0.1:8794` → `node --no-warnings server/index.js`。**不内置 node.exe，需系统已装 Node 22+**；服务端仅依赖 express，故 `npm install --omit=dev` 后即可脱离 vite/react 运行。
- 发布物副本同时保存在工作区 `d:\中考百日逆袭\release\`（不在 git 仓库内）：`BainianNixi-Zhongkao-Chinese-v1.0.0-Portable.zip`、`INSTALL.md`、`SHA256SUMS.txt`。

### 10.3 Git 远端与发布流程

```powershell
# 远端
# origin = https://github.com/cctvcntv/zhongkao-bainian-nixi-chinese.git
# gitee  = https://gitee.com/my2021eof/zhongkao-bainian-nixi-chinese.git
git push origin main
git push gitee main
```

- GitHub 使用 `gh` CLI（本机已登录 `cctvcntv`）：
  - `gh release create v1.0.0 -R cctvcntv/zhongkao-bainian-nixi-chinese --title "…" --notes-file <md> <assets...>`
  - 更新：`gh release edit v1.0.0 -R … --notes-file <md>`；`gh release upload v1.0.0 -R … --clobber <files...>`
- Gitee 使用 API v5 + 本机 git 凭据（`git credential fill` 取 token，勿打印）：
  - 建仓：`POST /api/v5/user/repos`；发行版：`POST /api/v5/repos/{owner}/{repo}/releases`（`tag_name,name,body,prerelease,target_commitish`）；上传附件：`POST .../releases/{id}/attach_files`（multipart 字段 `file`）；删除旧发行版：`DELETE .../releases/{id}`。
  - 现网 `v1.0.0` 的 zip 附件名为 `BainianNixi-Zhongkao-Chinese-v1.0.0-Portable.zip`（约 1.5MB）。
- 网络提示：`github.com:443` 直连偶发超时；`gh api`/`uploads.github.com` 通常可用。若 `git push origin` 失败可重试或临时走 `gh-proxy.com` 等代理（注意代理不携带 gh 凭据时无法 push）。Gitee 稳定。

### 10.4 版本号约定

- 目前 `package.json` 为 `1.0.0`，Release 标签 `v1.0.0`（含两次修订：右下角悬浮宠物、文档）。
- 后续建议：功能/内容变更 → `v1.0.x`；新学段/新模块 → `v1.1.0`；迁移到其他学科 → 另起仓库（命名参照 `gaokao-bainian-nixi-<subject>` 的规则，如 `zhongkao-bainian-nixi-math`）。

---

## 11. 二次开发 How-to（常见任务）

### 11.1 新增一张背记卡

在对应 `data/recite-*.json` 末尾加对象（字段见 §7.1），`id` 不重名、`stage` 正确、`scene` 取已有 22 场景之一。重启服务看 `/api/health` 的 `recite` +1。

### 11.2 新增直播精读 / 攻略 / 题目 / 范文

- 精读：在 `data/readings-a.json` 或 `readings-b.json` 加对象；`quiz[].answer` 是选项下标（0 起）。
- 攻略：在 `playbooks.json` / `playbooks-extra.json` / `playbooks-stage.json` 加对象；学段专属须写 `stages`，并决定是否需要同名题组。
- 题目：在 `practice*.json` 的 `questions` 加对象，`sets` 填归属题组；注意 `choice` 用 `answer`（下标），`fill` 用 `answerText`+`accept`，`short` 用 `answerText`。
- 新题组：在 `practice.json` 的 `sets` 加 `{id,title,desc}`；若要每日一练用到，改 `server/stages.js` 的 `buckets`；若要学段专属，加进 `EXCLUSIVE_SETS` 并同步 `CATEGORY_OF_SET`（`engine.js`）。
- 范文：在 `essays.json` 的 `samples` 加对象，`promptRef` 指向已有 `prompts[].id`。

### 11.3 调整某学段的组卷 / 权重 / 时长

1. `server/stages.js`：改 `STAGE_META.<stage>.buckets` 或 `weights` / `minutes`。
2. `src/stages.ts`：同步展示用的 `structure / structureShort / weights / minutes`。
3. 检查 `buckets` 里引用的题组 id 在 `practice*.json` 里存在且题量足够（例如 bucket 要 2 题但题组只有 1 题，会靠兜底补齐或不足 6 题）。
4. `npm run smoke` 的“每日一练取到 6 题”“六维名称适配初中”应仍通过。

### 11.4 新增一个页面

1. `src/pages/XxxPage.tsx`：用 `apiGet/apiPost` 取数，外层 `PageHead` + `card` 结构。
2. `src/App.tsx`：`import` 页面，在 `Gated` 的 `<Routes>` 加 `<Route path="/xxx" element={<XxxPage />} />`；需要入口则加到 `NAV_LEARN/NAV_HABIT/NAV_INPUT/NAV_RELAX/NAV_FEEDBACK` 之一（或 `BOTTOM`）。
3. 样式追加到 `src/styles-zh.css`（带 `@media`），不要写内联大段样式。
4. 若需要新接口：在 `server/index.js` 加路由（用 `wrap`），逻辑放 `engine.js`，数据访问走 `db.js`；新表加到 `db.js` 的 `DDL` 数组。
5. 如果是学习动作要计 XP/连续天数，记得 `bumpDaily` + `logActivity`，并在 `resetUserData` 里决定是否清空该表。
6. 跑 `npm run typecheck && npm run build && npm run smoke`，浏览器看桌面 + 手机。

### 11.5 修改主题颜色 / 圆角 / 字号

在 `src/styles-zh.css` 的 `:root` 覆盖变量（`--coral` 等），组件里已用变量，无需逐个改。新增硬编码颜色尽量复用 `var(--…)`。

### 11.6 调整宠物成长或番茄钟行为

- 成长阈值/文案：`server/engine.js` 的 `PET_STAGES`（同时影响 API 的 `stageIndex/stages/nextAt`）；经验公式在 `recordFocus`（`gained`）。
- 前端形态外观：`src/components/FocusPet.tsx`（`BODY_SCALES`、按 `s` 叠加的特征）；动画在 `styles-zh.css` 的 `.pet-*`。
- 番茄钟预设/小憩时长/提示音：`src/pages/FocusPage.tsx` 顶部 `PRESETS`、`BREAK_MINUTES`、`playChime()`；倒计时状态只存在于组件内（刷新/切页会丢，若要做跨页持久需存 `localStorage` 或服务端，参考同系列英语版 `PetDock` 的 `localStorage` 方案）。

### 11.7 新增 AI 能力

1. `server/ai.js` 写提示词构造函数（参照 `promptExplainQuestion`）。
2. `server/index.js` 在 `/api/ai` 组下加路由，入参先 `cap()` 截断再交给提示词；调用 `llmStream(res, messages, {maxTokens, temperature})`；记 `logActivity(kind='ai', ref='…')`。
3. 前端用 `apiStream('/api/ai/xxx', body, {onDelta, onDone, onError})`，渲染用 `<Markdown>`。
4. 注意所有 `/api/ai/*` 自动受 `requireLicense` 保护，无需重复判断。

### 11.8 调注册码 / 换 AI 供应商

- 注册码格式与密钥在同系列所有项目共享（`server/license.js` 的 `SHARED_SECRET` 与派生标签），**改它会导致已有注册码全部失效**；一般不要动。
- 换供应商：改 `ai.js` 的 `endpoint()/model` 与 `getLlmConfig()`；若请求/响应格式兼容 OpenAI 可只改 `DEEPSEEK_BASE_URL` 与模型名。

---

## 12. 迁移到其他学科（模板复用指南）

语文是打样模板，后续数学/英语/物理等学科按以下方式复制改造（代码骨架基本不动）：

1. **复制目录**：新建 `d:\中考百日逆袭\百日逆袭（数学）` 等，排除 `node_modules/.git/dist/data/app.db`；改 `package.json` 的 `name`/`description`、`index.html` 标题、`vite.config.ts` 端口与代理、`server/index.js` 默认 `PORT`（错开 8794）、`server/engine.js` 导出 `app` 名、`scripts/smoke.mjs` 断言。
2. **学段元数据**：`server/stages.js` + `src/stages.ts`：改六维 key/名称与权重、`buckets`、`structureText`、`cognitive/mind/focuses` 等。六维 key 在 `engine.js` 的 `getStats`、`src/pages/ReportPage.tsx`、`server/ai.js` 的报告提示词里都有引用，需同步。
3. **背记卡类别**：`server/db.js` 的 `RECITE_KINDS`、`engine.js` 的 `KIND_ORDER`、`src/pages/TodayPage.tsx` 的 `KIND_NAME`、`data/recite-*.json` 的 `kind` 四处一致。
4. **内容资产**：按 §7 的 schema 重写 `data/*.json`（数学：公式卡/模型卡、几何图景；英语：词汇卡、语法卡；物理：实验卡、模型卡）。`syllabus-poems.json` 换成该学科的“必背清单”（公式/词汇表/实验清单），`poemCoverage` 的匹配逻辑可按学科改写。
5. **图文场景**：`ReciteArt.tsx` 可保留并按学科新增/替换场景；`palette` 与 `scene` 取值需与数据一致；或为学科新建一个 `XxxArt.tsx` 组件并在用到 `ReciteArt` 的页面替换 import。
6. **AI 提示词**：`server/ai.js` 内系统提示、五段式讲解、作文/主观题点评、报告建议全部按学科改写。
7. **视觉**：新建 `src/styles-<学科>.css` 或在 `styles-zh.css` 基础上改主题变量；保留 `focus`/`pet` 组件即可复用番茄钟与宠物（宠物形象可按学科重绘 `FocusPet.tsx`，接口仍用 `/api/focus`）。
8. **验证**：`typecheck` / `build` / `smoke` + 桌面/手机走查；最后按 §10 建仓与发布。

---

## 13. 已知限制与技术债（接手请知悉）

| 级别 | 项 | 说明 / 建议 |
| --- | --- | --- |
| 中 | `exportUserData` 不含专注与宠物 | `focus_sessions`、`pet`（以及 `activity`）未进导出 JSON；若有人依赖备份恢复需补上 |
| 中 | 学段元数据双份维护 | `server/stages.js` 与 `src/stages.ts` 手工同步，容易漏改；可考虑让前端直接从 `/api/settings` 的 `stages/stageInfo` 取值 |
| 中 | 无 CSV/JSON 导入 | 仅支持导出，没有导入恢复接口 |
| 中 | 番茄钟状态不跨页 | `FocusPage` 刷新或切换路由即丢失进行中的计时；同系列英语版用 `localStorage` 持久化了 `endAt`，可移植 |
| 低 | 攻略 id 与专项题组 id 不一致 | 学段专属攻略 `pb-gX-yuwen` 与题组 `pb-gX` 不同名，`hasSet=false`、`drillCount=0`，暂无自动跳转 |
| 低 | 兜底题仅来自 `set-daily` | 若 buckets 配比导致不足 6 题且无 `set-daily` 兜底题，会返回少于 6 题 |
| 低 | 无 lint / 无前端单测 / 无 E2E | 只有 `tsc` 与 49 项冒烟；可补 ESLint 与 Playwright/agent-browser 用例 |
| 低 | 服务端无类型检查 | `server/*.js` 为纯 JS；改名/改签名只靠冒烟兜底 |
| 低 | 数据库无版本迁移框架 | 只有 `CREATE TABLE IF NOT EXISTS` + `users.stage` 一处 `ALTER`；加列/改表需自行写幂等迁移 |
| 低 | 安全边界 | 仅监听 `127.0.0.1`、Cookie `SameSite=Lax`；无请求限流、无 CSRF Token、无登录失败锁定；token 明文存库；注册码密钥与联系人硬编码。若改 `HOST=0.0.0.0` 对外提供服务需先评估 |
| 低 | 时区依赖服务器本机 | 跨时区部署会使 `daily.date` 与专注统计错位 |
| 低 | 遗留字段/样式 | `USER_DEFAULTS.province`、`publicUser` 里的 `province`、`api.ts` 的英文词工具、`styles-extra.css` 小游戏样式均为高考版遗留，可清理但非必需 |
| 低 | 前端单包体积大 | JS 约 870KB（recharts 占比较多），`chunkSizeWarningLimit` 已放宽；可做路由级懒加载 |
| 低 | `data/*.json` 加载失败静默回退 | `readJson` 吞异常返回 fallback；若计数异常先检查 JSON 语法 |
| 低 | `/api/health` 暴露内容计数 | 本机工具，可接受 |

---

## 14. 排障 FAQ

| 现象 | 原因与处理 |
| --- | --- |
| 启动报端口占用 `EADDRINUSE` | 本机 8794 可能被同系列其他学科（如高考地理）占用；用 `$env:PORT='8796'` 换端口，前端开发时记得同步 `vite.config.ts` 的 proxy |
| 启动时提示 `ExperimentalWarning: SQLite is an experimental feature` | Node 22 的 `node:sqlite` 提示；脚本已加 `--no-warnings`，自行直接 `node server/index.js` 可忽略 |
| 页面空白 / 刷新 404 | `dist/` 不存在且访问的是 8794：先 `npm run build`；开发期请访问 Vite 的 5181 |
| 改了 `data/*.json` 页面没变化 | 服务端进程启动时已缓存内容，重启 `node`（`npm run dev` 也要重启） |
| 登录后马上跳回登录页 | Cookie 过期或 `data/app.db` 被替换；重新登录；检查 `AUTH_FREE` 与系统时间 |
| 接口 401 | 未登录/过期；`api.ts` 会派发 `auth:unauthorized` 自动回登录页 |
| 接口 403 `LICENSE_REQUIRED` | AI 需注册码；到「设置 → 注册码」激活；`/api/license` 可查状态与到期日 |
| 激活注册码 502 | 注册码解密有效但 DeepSeek 连通性测试失败（网络/Key 无效），检查网络后重试；未落库 |
| 每日一练不足 6 题 | 该学段 buckets 中某题组题量不足且 `set-daily` 兜底题用完；补题或调 `buckets` |
| 选择题/默写提交总是判错 | 接口不下发答案，需按 `choice` 传下标（0 起）、`fill` 传 `answerText` 同义串；自动化测试用本地题库 `answerKey` |
| 专注统计凌晨记到昨天 | 已修：`focus_sessions.created_at` 存 UTC，SQLite `date(created_at,'localtime')` 换算本地日期；新增统计请沿用 |
| 宠物不涨经验 | `/api/focus` 的 `minutes` 需 ≥1；前端「提前结束并记录」在不足 1 分钟时禁用 |
| 手机端底部导航遮住内容 | 页面需在 `.main` 内正常流式排布并留出底栏高度；悬浮元素用 `bottom: calc(78px + env(safe-area-inset-bottom))`（参考 `.pet-fab`） |
| 冒烟测试某项失败 | 先看控制台 `[server]` 行与服务端日志；判分类断言核对 `answerKey`；若因日期轮换，检查是否依赖了当天题目 |
| `git push origin` 连接超时 | GitHub 直连偶发超时，重试；或临时用代理远程；Gitee 一般正常 |

---

## 附录 A · 术语表

| 术语 | 含义 |
| --- | --- |
| 学段 stage | `chu/g1/g2/g3`，本项目的核心维度，替代高考版的考区卷型 |
| buckets | 学段元数据里“每日一练由哪些题组各抽几题”的配方 |
| 最近发展区投放 | 新背队列只投 `stageRank ≤ 当前学段` 的内容，当前学段优先 |
| 每日四环 | 间隔复习 → 图景新背 → 每日精读 → 每日一练 |
| FSRS 风格模型 | 本项目的 S（稳定性）/D（难度）/R（保持率）幂律记忆模型，非官方 FSRS 库 |
| 小墨 | 专注自习室的陪学宠物，4 形态 |
| 学段专属题组/攻略 | 被 `EXCLUSIVE_SETS` 或 `stages` 限定只能由某学段使用的资源 |
| 注册码 | `GKL1.*` 系统授权码，内含 DeepSeek Key 与到期日，与同系列项目通用 |

## 附录 B · 数据表关系（简化 ER）

```
users(1) ──< user_prefs
users(1) ──< auth_tokens
users(1) ──< daily            (user_id,date) 唯一
users(1) ──< activity         (事件流水，正确率/时段统计来源)
users(1) ──< item_memory      (user_id,item_id) 唯一；item_id → RECITE.id（内存）
users(1) ──< reading_attempts reading_id → READINGS.id
users(1) ──< practice_attempts set_id → PRACTICE_SETS.id；detail_json 存逐题判分
users(1) ──< essay_attempts    sample_id → ESSAY_SAMPLES.id
users(1) ──< plan_tasks        (按 date 组织 7 天)
users(1) ──< feihua_sessions
users(1) ──1 pet               (懒创建)
users(1) ──< focus_sessions
settings / meta                (全局，无 user_id)
```

## 附录 C · 版本记录

| 版本 | 内容 |
| --- | --- |
| `v1.0.0`（`e767796`） | 中考语文打样版：四学段、150 张背记卡、8 精读、14 攻略、49 题、34 知识点、110 必背、5 作文题 + 3 范文、9 学法、8 心态卡、番茄钟与宠物「小墨」、49 项冒烟 |
| `v1.0.0` 修订（`69b915d`、`9b37f5d`） | README 补充远端地址；首页右下角悬浮宠物（参考英语学科 PetDock）并移除侧栏宠物按钮；冒烟判分用例改读本地题库答案；新增本文档 |

---

*本文档随代码演进请同步更新；涉及接口/表结构/内容 schema 的改动，请在对应章节与“版本记录”各补一行。*
