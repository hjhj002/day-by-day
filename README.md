# Day by Day

Day by Day 是一个 Tauri 桌面待办工作台。界面使用 React + TypeScript，后端使用 Rust + Axum + sqlx，数据持久化到 PostgreSQL。

## 架构

```text
src/
├── domain/        # 任务、清单、步骤与输入类型
├── services/      # Tauri invoke / HTTP API 传输层
├── hooks/         # 任务板状态、加载、错误与异步命令
├── pages/         # 页面编排与派生视图状态
├── components/    # 导航、进度、任务面板、专注面板、反馈等组件
└── styles/        # 界面视觉系统与响应式规则

src-tauri/
├── migrations/    # PostgreSQL 建表与首次种子数据
└── src/
    ├── domain.rs       # Rust 领域模型与请求 DTO
    ├── repository.rs   # sqlx 数据访问
    ├── service.rs      # 校验与业务编排
    ├── commands.rs     # Tauri 原生命令
    ├── desktop.rs      # macOS 菜单栏最近 5 项任务与到点提醒调度
    ├── ai.rs           # LangChain 模型封装（兼容 OpenAI 接口）
    ├── http.rs         # Axum 路由（浏览器开发 / 独立 API）
    ├── service.rs      # 业务校验、Markdown 文件读写与安全路径
    ├── state.rs        # 数据库配置与惰性重连
    └── server.rs       # 独立 API 服务入口
```

桌面应用通过 Tauri `invoke` 调用同一套 Rust 服务和 PostgreSQL 数据；浏览器开发模式通过本机 `127.0.0.1:4317` 上的 Axum HTTP API 访问相同业务逻辑。

## 本地运行

需要 Node.js、pnpm、Rust、Tauri 系统依赖与 PostgreSQL。

```sh
createdb day_by_day
cp .env.example .env
```

按本机 PostgreSQL 用户修改 `.env` 中的 `DATABASE_URL`。连接首次建立时，Rust 会自动执行 `src-tauri/migrations` 中的迁移并写入示例任务。

桌面应用：

```sh
pnpm install
pnpm tauri dev
```

浏览器开发模式需要同时启动独立 Rust API 与 Vite：

```sh
cargo run --manifest-path src-tauri/Cargo.toml --bin day-by-day-server
pnpm dev
```

可用环境变量：

- `DATABASE_URL`：PostgreSQL 连接地址；未设置时默认使用当前系统用户连接 `127.0.0.1:5432/day_by_day`。
- `DAY_BY_DAY_API_ADDR`：独立 HTTP API 监听地址，默认 `127.0.0.1:4317`。
- `DAY_BY_DAY_VAULT_DIR`：Markdown 记录的初始根目录，默认 `~/Documents/Day by Day`。应用内保存过新位置后，以 PostgreSQL 中的设置为准。
- `VITE_API_BASE_URL`：浏览器模式的 API 地址，默认 `http://127.0.0.1:4317/api`。
- `OPENAI_API_KEY`：LangChain 使用的模型密钥；留空时 AI 模块自动禁用。
- `OPENAI_BASE_URL`：兼容 OpenAI Chat Completions 的服务地址。
- `OPENAI_MODEL`：模型名称，默认 `gpt-4o-mini`。

## 数据模型

- `task_lists`：清单，包含名称、颜色与排序。
- `tasks`：任务，包含所属清单、日期类型、优先级、计划时间、完成状态与排序。
- `task_steps`：任务步骤，包含完成状态与排序。

当前页面已接入：读取任务板、创建任务、创建清单、完成任务、撤销完成、勾选步骤。数据库写入失败时界面会保留原状态并显示错误提示；首次连接失败时会进入可重试的连接状态页。

## Markdown 记录

点击任意任务会打开右侧 Markdown 记录面板，可切换源码编辑与 GFM 渲染预览，支持标题、列表、任务清单、引用、代码块、表格与链接。输入停顿后自动保存，也支持 `Command/Ctrl + S`。

每条任务对应一个独立目录，文件由 Rust 后端直接写入磁盘：

```text
~/Documents/Day by Day/
└── 产品设计/
    └── 整理年度复盘的故事线-00000001/
        └── note.md
```

清单名和任务名会先移除路径分隔符、控制字符与目录穿越片段，再附加任务 UUID 的短 ID 保证唯一。Markdown 文件与任务业务数据分开保存：PostgreSQL 保存任务结构，文件系统保存长篇记录。

在记录面板底部点击“更改位置”可以运行时修改存放目录：

- 桌面应用提供原生文件夹选择器，也可以直接输入绝对路径或 `~/` 开头的路径。
- 新位置保存到 PostgreSQL 的 `app_settings` 表，Rust 服务重启或应用重启后继续生效。
- 默认勾选“将已有 Markdown 记录移到新位置”，迁移成功后清理旧 `note.md` 与空目录。
- 如果目标目录存在内容不同的同名记录，迁移会停止并保留原文件，不会覆盖。
- 新位置不能与当前位置互为上级或下级目录。

## 时间范围、提醒与菜单栏

新建任务时可选择开始与结束时间，结束时间必须晚于开始时间。桌面端在开始时间到达时通过 Tauri 原生消息对话框询问是否开始处理；选择“10 分钟后提醒”会在前端再次询问。浏览器开发模式使用同内容的页面弹窗作为降级。

macOS 菜单栏常驻 Day by Day 模板图标，每 8 秒刷新最近 5 条未完成任务，按今天、明天、待安排及开始时间排序。点击菜单中的任务会显示主窗口、定位任务并打开 Markdown 记录。提醒状态记录在 `task_prompt_log`，同一天同一任务不会重复触发。

任务和清单均提供删除按钮，确认后由 PostgreSQL 级联删除并清理关联的 `note.md`。清单还支持编辑名称与颜色，改名时同步迁移清单文件夹；最后一个清单不能删除。

## LangChain

`src-tauri/src/ai.rs` 使用 `langchain-rust` 封装兼容 OpenAI 接口的模型。当前提供：

- `GET /api/ai/status` / Tauri `ai_status`：返回是否已配置、提供方与模型。
- `POST /api/ai/chat` / Tauri `ai_chat`：传入 `{ "prompt": "..." }`，返回模型内容。

未配置 `OPENAI_API_KEY` 时服务保持可用，AI 调用会返回明确的配置提示，不影响待办、Markdown、提醒和菜单栏功能。

## 检查

```sh
pnpm exec tsc --noEmit
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo check --manifest-path src-tauri/Cargo.toml --all-targets
```
