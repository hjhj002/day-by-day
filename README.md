# Day by Day

> 一款 macOS 桌面待办工作台：把今天的事写下来，一件一件慢慢完成。

[![Tauri](https://img.shields.io/badge/Tauri-2.x-24C8DB?logo=tauri&logoColor=white)](https://tauri.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Rust](https://img.shields.io/badge/Rust-2024-000000?logo=rust&logoColor=white)](https://www.rust-lang.org)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-sqlx-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org)

## 项目简介

**Day by Day** 是一个以“今天”为中心的桌面待办工作台。它用 React + TypeScript 构建界面，用 Rust（Tauri 2 + Axum + sqlx）承载业务与数据访问，把结构化的任务数据存入 PostgreSQL，把每条任务的长篇记录以 Markdown 文件保存在本地。

它不是又一个堆满列表的清单工具：界面围绕「今日工作台」组织，配合收集箱、即将到来与已完成视图，再加上 macOS 菜单栏常驻的最近任务与到点提醒，让你每天只需要关心眼前这一小步。每条任务都可以展开成一份独立的 Markdown 记录，边写边自动保存，也支持接入兼容 OpenAI 接口的模型做 AI 辅助。

## 功能特性

### 任务与清单

- **多视图工作台**：今日工作台、即将到来、已完成、收集箱，以及按清单筛选的独立视图。
- **任务属性**：归属清单、日期类型（今天 / 明天 / 以后 / 收集箱 / 往期）、优先级（高 / 中 / 低）、开始与结束时间、完成状态。
- **任务步骤**：把一件任务拆成可勾选的子步骤，逐个完成。
- **清单管理**：新建、编辑名称与颜色、删除（级联清理关联任务与记录文件）；最后一个清单不可删除。
- **搜索与筛选**：按关键词搜索当前视图任务，按全部 / 待完成 / 已完成筛选。
- **完成与撤销**：一键完成任务，也支持撤销完成，回到待办状态。
- **错误兜底**：数据库写入失败时界面保留原状态并给出提示；首次连接失败进入可重试的连接状态页。

### 关联资源

- 每条任务可关联**多个**文件夹、软件与网站：新建任务时点「关联资源」逐个添加（支持多选文件/软件），也可在「编辑任务」里随时增删。
- 文件夹可选择已有目录，或勾选「创建新文件夹」在保存时自动创建；软件支持应用名称（如 `Visual Studio Code`）或 `.app` 路径；网站自动补全 `https://` 并校验协议。
- 在右侧专注面板和任务记录面板中，每个资源都是独立按钮，点击即可一键打开。

### 弹幕提醒

- 未完成的任务会时不时化作弹幕飘过屏幕，提醒你回来完成眼前这一件（优先今日任务）。
- 桌面端弹幕显示在覆盖整个屏幕的透明置顶窗口中，鼠标可穿透、不抢焦点，切换应用或最小化主窗口也能看到。
- 顶栏「弹幕」按钮打开设置：可开启 / 关闭、选择**弹幕风格**（经典飘屏、霓虹灯牌、柔和气泡、复古终端）与提醒节奏（悠闲 / 适中 / 活跃 / **自定义间隔 5–600 秒**），并支持实时预览。
- 弹幕窗口会跟随主显示器变化自动调整大小与位置，始终覆盖整个屏幕。
- 弹幕设置保存在本机浏览器存储中，重启应用后继续生效。

### 今日工作台

- 今日专注与节奏面板：当日简报、专注任务、一周节奏与完成足迹。
- 右侧栏聚合待办详情与任务记录入口，桌面端与窄屏（移动端宽度）均有对应布局。

### Markdown 任务记录

- 点击任意任务打开右侧记录面板，默认**分屏边写边看**：左侧源码、右侧 GFM 实时渲染（标题、列表、任务清单、引用、代码块、表格、链接），也可切换为纯编辑或纯预览。
- **支持粘贴或插入图片**（PNG / JPEG / GIF / WebP，单张不超过 15 MB）：截图或复制的图片直接粘贴进编辑器，也可点工具栏「插入图片」选择文件；图片保存到任务记录目录的 `images` 文件夹，Markdown 中以相对路径引用，预览实时渲染。更改存放位置时图片会随记录一起迁移，删除任务时一并清理。
- 点「独立成窗」把记录移入独立窗口继续编辑，同样边写边看；窗口关闭前会保存未写入的内容。
- 输入停顿后自动保存，也支持 `Command/Ctrl + S` 手动保存。
- 每条任务对应独立目录与 `note.md`，由 Rust 后端直接写入磁盘；清单名、任务名会先做路径安全清洗，再附加任务短 ID 保证唯一。
- 可在应用内**更改存放位置**：原生文件夹选择器或输入绝对路径 / `~/` 路径；默认将已有记录迁移到新位置，遇到内容不同的同名文件会停止迁移、绝不覆盖。

### 时间、提醒与菜单栏

- 新建任务可设置开始与结束时间（结束时间必须晚于开始时间）。
- 开始时间到达时，桌面端通过原生消息对话框询问是否开始处理；选择“10 分钟后提醒”会在前端再次询问。
- macOS 菜单栏常驻模板图标，每 8 秒刷新最近 5 条未完成任务（按今天、明天、待安排及开始时间排序）；点击任务会显示主窗口、定位任务并打开 Markdown 记录。
- 提醒状态记录在 `task_prompt_log`，同一天同一任务不会重复打扰。

### AI 助手（可选）

- 基于 `langchain-rust` 封装兼容 OpenAI 接口的模型。
- 未配置 `OPENAI_API_KEY` 时 AI 模块自动禁用，不影响待办、记录、提醒和菜单栏功能。

## 技术栈

| 层级 | 技术 |
| --- | --- |
| 桌面壳 | Tauri 2（托盘图标、原生对话框、文件选择器） |
| 前端 | React 19、TypeScript 6、Vite 8、lucide-react、react-markdown + remark-gfm |
| 后端 | Rust（edition 2024）、Axum 0.8、sqlx 0.8（PostgreSQL）、tokio、tower-http |
| AI | langchain-rust（OpenAI 兼容接口） |
| 数据存储 | PostgreSQL（任务结构）+ 本地文件系统（Markdown 记录） |

桌面应用通过 Tauri `invoke` 调用 Rust 服务并直连 PostgreSQL；浏览器开发模式通过本机 `127.0.0.1:4317` 上的 Axum HTTP API 访问同一套业务逻辑。

## 项目结构

```text
day-by-day/
├── src/                      # 前端（React + TypeScript）
│   ├── domain/               # 任务、清单、步骤与输入类型
│   ├── services/             # Tauri invoke / HTTP API 传输层
│   ├── hooks/                # 任务板状态、Markdown 记录、到点提醒
│   ├── pages/                # 页面编排与派生视图状态
│   ├── components/           # 导航、进度、任务面板、专注面板、反馈等
│   └── styles/               # 界面视觉系统与响应式规则
└── src-tauri/                # 桌面端（Rust + Tauri 2）
    ├── migrations/           # PostgreSQL 建表、设置表与首次种子数据
    └── src/
        ├── domain.rs         # 领域模型与请求 DTO
        ├── repository.rs     # sqlx 数据访问
        ├── service.rs        # 校验、业务编排、Markdown 读写与安全路径
        ├── commands.rs       # Tauri 原生命令
        ├── desktop.rs        # macOS 菜单栏最近任务与到点提醒调度
        ├── ai.rs             # LangChain 模型封装
        ├── http.rs           # Axum 路由（浏览器开发 / 独立 API）
        ├── state.rs          # 数据库配置与惰性重连
        └── server.rs         # 独立 API 服务入口
```

## 快速开始

### 环境要求

- macOS（打包目标为 `.app` / `.dmg`）
- Node.js + pnpm
- Rust 工具链（stable）
- PostgreSQL

### 本地运行

```sh
createdb day_by_day
cp .env.example .env
```

按本机 PostgreSQL 用户修改 `.env` 中的 `DATABASE_URL`。首次建立连接时，Rust 会自动执行 `src-tauri/migrations` 中的迁移并写入示例任务。

桌面应用：

```sh
pnpm install
pnpm tauri dev
```

浏览器开发模式（同时启动独立 Rust API 与 Vite）：

```sh
cargo run --manifest-path src-tauri/Cargo.toml --bin day-by-day-server
pnpm dev
```

### 环境变量

| 变量 | 说明 |
| --- | --- |
| `DATABASE_URL` | PostgreSQL 连接地址；未设置时默认连接当前系统用户的 `127.0.0.1:5432/day_by_day` |
| `DAY_BY_DAY_API_ADDR` | 独立 HTTP API 监听地址，默认 `127.0.0.1:4317` |
| `DAY_BY_DAY_VAULT_DIR` | Markdown 记录的初始根目录，默认 `~/Documents/Day by Day`；应用内保存过新位置后以数据库设置为准 |
| `VITE_API_BASE_URL` | 浏览器模式的 API 地址，默认 `http://127.0.0.1:4317/api` |
| `OPENAI_API_KEY` | LangChain 使用的模型密钥；留空时 AI 模块自动禁用 |
| `OPENAI_BASE_URL` | 兼容 OpenAI Chat Completions 的服务地址 |
| `OPENAI_MODEL` | 模型名称，默认 `gpt-4o-mini` |

### 打包与检查

```sh
pnpm tauri build          # 生成 macOS 应用包与 DMG
pnpm exec tsc --noEmit    # 前端类型检查
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo check --manifest-path src-tauri/Cargo.toml --all-targets
```

## 数据模型

- `task_lists`：清单，包含名称、颜色与排序。
- `tasks`：任务，包含所属清单、日期类型、优先级、计划时间、完成状态、排序，以及关联的文件夹路径、软件与网站。
- `task_steps`：任务步骤，包含完成状态与排序。
- `app_settings`：应用设置（如 Markdown 记录存放位置）。
- `task_prompt_log`：到点提醒触发记录，避免同日重复提醒。

## Markdown 记录存储

每条任务对应一个独立目录，目录名由清单名与任务名做安全清洗后附加任务短 ID 组成：

```text
~/Documents/Day by Day/
└── 产品设计/
    └── 整理年度复盘的故事线-00000001/
        └── note.md
```

Markdown 文件与任务业务数据分开保存：PostgreSQL 保存任务结构，文件系统保存长篇记录。应用内更改存放位置后，新位置写入 `app_settings`，重启后继续生效；新位置不能与当前位置互为上级或下级目录。

## API 概览

Axum 服务与 Tauri 命令提供一致的业务能力：

- `GET /api/ai/status` / Tauri `ai_status`：返回 AI 是否已配置、提供方与模型。
- `POST /api/ai/chat` / Tauri `ai_chat`：传入 `{ "prompt": "..." }`，返回模型内容。

未配置 `OPENAI_API_KEY` 时服务保持可用，AI 调用会返回明确的配置提示。
