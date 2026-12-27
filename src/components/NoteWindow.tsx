import { listen } from "@tauri-apps/api/event";
import {
  AlertCircle,
  Check,
  Columns2,
  Eye,
  FileText,
  ImagePlus,
  LoaderCircle,
  PencilLine,
  Save,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClipboardEvent } from "react";
import type { Task } from "../domain/todo";
import { useTaskNote } from "../hooks/useTaskNote";
import { todoApi } from "../services/todoApi";
import {
  findPastedImageFile,
  ImageInsertButton,
  insertImageSnippet,
  MarkdownNotePreview,
} from "./NoteImages";

type NoteMode = "split" | "edit" | "preview";

function isTauriRuntime() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function taskIdFromHash() {
  const hash = window.location.hash.replace(/^#\/?/, "").trim();
  return hash || null;
}

/**
 * The standalone Markdown window: editor and rendered preview stay in sync
 * with every keystroke, and content auto-saves to the task's note.md file.
 */
export function NoteWindow() {
  const [taskId, setTaskId] = useState<string | null>(taskIdFromHash);
  const [task, setTask] = useState<Task | null>(null);
  const [missing, setMissing] = useState(false);
  const [mode, setMode] = useState<NoteMode>("split");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const taskIdRef = useRef(taskId);
  taskIdRef.current = taskId;

  const {
    content,
    filePath,
    phase,
    error,
    imageError,
    dirty,
    updateContent,
    saveCurrent,
    reload,
    attachImage,
    clearImageError,
  } = useTaskNote(taskId);

  const insertImageFile = useCallback(
    async (file: File) => {
      const snippet = await attachImage(file);
      if (!snippet) return;
      insertImageSnippet(textareaRef.current, snippet, content, updateContent);
    },
    [attachImage, content, updateContent],
  );

  const handlePaste = useCallback(
    (event: ClipboardEvent<HTMLTextAreaElement>) => {
      const file = findPastedImageFile(event);
      if (!file) return;
      event.preventDefault();
      void insertImageFile(file);
    },
    [insertImageFile],
  );

  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  const saveCurrentRef = useRef(saveCurrent);
  saveCurrentRef.current = saveCurrent;

  // Resolve the task's title and list from the board so the window header
  // stays correct even after the task was renamed elsewhere.
  useEffect(() => {
    if (!taskId) {
      setTask(null);
      setMissing(false);
      return;
    }
    let cancelled = false;
    void todoApi
      .getBoard()
      .then((board) => {
        if (cancelled) return;
        const found = board.tasks.find((item) => item.id === taskId) ?? null;
        setTask(found);
        setMissing(!found);
      })
      .catch(() => {
        if (cancelled) setTask(null);
      });
    return () => {
      cancelled = true;
    };
  }, [taskId]);

  const applyTaskId = useCallback(
    (next: string) => {
      const current = taskIdRef.current;
      if (current && current !== next && dirtyRef.current) {
        void saveCurrentRef.current();
      }
      setTaskId(next);
      setMode("split");
    },
    [],
  );

  const closeAfterSave = useCallback(async () => {
    if (phase === "saving" || phase === "loading") {
      // Let the close-request handler try again shortly.
      return false;
    }
    const saved = dirty ? await saveCurrent() : true;
    if (saved) {
      await todoApi.closeNoteWindow();
    }
    return saved;
  }, [dirty, phase, saveCurrent]);

  const closeRef = useRef(closeAfterSave);
  closeRef.current = closeAfterSave;

  useEffect(() => {
    if (!isTauriRuntime()) return;
    const unlisteners: Array<Promise<() => void>> = [
      listen<string>("note:open", (event) => {
        const next = (event.payload ?? "").trim();
        if (next) applyTaskId(next);
      }),
      listen<{ taskId: string }>("note:task-deleted", (event) => {
        if (taskIdRef.current === event.payload.taskId) {
          setTaskId(null);
          setMissing(true);
        }
      }),
      listen("note:save-now", () => {
        void closeRef.current();
      }),
    ];
    return () => {
      unlisteners.forEach((pending) => {
        void pending.then((stop) => stop()).catch(() => undefined);
      });
    };
  }, [applyTaskId]);

  useEffect(() => {
    if (mode !== "preview" && (phase === "ready" || phase === "saved")) {
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [mode, phase, taskId]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveCurrent();
      }
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        void closeRef.current();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [saveCurrent]);

  const loading = phase === "loading";
  const saving = phase === "saving";
  const errored = phase === "error";
  const statusText = loading
    ? "正在读取文件"
    : saving
      ? "正在保存"
      : errored
        ? "保存失败"
        : dirty
          ? "等待自动保存"
          : phase === "saved"
            ? "已保存到文件"
            : "尚未写入";

  return (
    <div className="note-window">
      <header className="note-window-head">
        <div className="note-window-heading">
          <span className="eyebrow">任务记录 · Markdown 独立窗口</span>
          <h1 className="note-window-title">
            {task ? task.title : taskId ? "正在读取任务…" : "任务记录"}
          </h1>
          <div className="note-context">
            <span className={`note-status ${errored ? "error" : ""}`}>
              {loading || saving ? (
                <LoaderCircle
                  className="note-spinner"
                  size={13}
                  aria-hidden="true"
                />
              ) : errored ? (
                <AlertCircle size={13} aria-hidden="true" />
              ) : (
                <Check size={13} aria-hidden="true" />
              )}
              {statusText}
            </span>
          </div>
        </div>
        <div className="note-mode-tabs" aria-label="记录显示方式">
          <button
            type="button"
            className={mode === "split" ? "active" : ""}
            aria-pressed={mode === "split"}
            onClick={() => setMode("split")}
          >
            <Columns2 size={15} aria-hidden="true" />
            分屏
          </button>
          <button
            type="button"
            className={mode === "edit" ? "active" : ""}
            aria-pressed={mode === "edit"}
            onClick={() => setMode("edit")}
          >
            <PencilLine size={15} aria-hidden="true" />
            编辑
          </button>
          <button
            type="button"
            className={mode === "preview" ? "active" : ""}
            aria-pressed={mode === "preview"}
            onClick={() => setMode("preview")}
          >
            <Eye size={15} aria-hidden="true" />
            预览
          </button>
        </div>
        <div className="note-window-actions">
          <ImageInsertButton
            onPickFile={(file) => void insertImageFile(file)}
            disabled={loading || saving}
          />
          <button
            type="button"
            className="note-save"
            onClick={() => void saveCurrent()}
            disabled={!dirty || loading || saving}
            title="保存（⌘S）"
          >
            {saving ? (
              <LoaderCircle className="note-spinner" size={15} aria-hidden="true" />
            ) : (
              <Save size={15} aria-hidden="true" />
            )}
            {saving ? "保存中" : "保存"}
          </button>
          <button
            type="button"
            className="note-window-close"
            onClick={() => void closeRef.current()}
            aria-label="关闭任务记录窗口"
            title="关闭（Esc）"
          >
            <X size={19} aria-hidden="true" />
          </button>
        </div>
      </header>

      {errored && (content || filePath) ? (
        <div className="note-error-bar" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{error}</span>
          <button type="button" onClick={() => void saveCurrent()}>
            重试保存
          </button>
        </div>
      ) : null}

      {imageError ? (
        <div className="note-image-error note-image-error-window" role="alert">
          <ImagePlus size={14} aria-hidden="true" />
          <span>{imageError}</span>
          <button
            type="button"
            onClick={clearImageError}
            aria-label="关闭图片提示"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      ) : null}

      {missing ? (
        <div className="note-window-missing" role="alert">
          <span className="empty-icon" aria-hidden="true">
            <FileText size={26} strokeWidth={1.6} />
          </span>
          <h2>{taskId ? "这条任务已不存在" : "还没有打开任务记录"}</h2>
          <p>在主窗口中点击一条任务，再选择「独立成窗」，就能在这里边写边看。</p>
        </div>
      ) : loading && !filePath ? (
        <div className="note-window-missing" aria-live="polite">
          <LoaderCircle className="note-spinner" size={24} aria-hidden="true" />
          <p>正在打开这条任务的 Markdown 文件…</p>
        </div>
      ) : (
        <div className={`note-window-body note-window-body-${mode}`}>
          {mode !== "preview" ? (
            <textarea
              ref={textareaRef}
              className="note-editor note-window-editor"
              value={content}
              onChange={(event) => updateContent(event.target.value)}
              onPaste={handlePaste}
              placeholder={
                task
                  ? `从这里开始记录「${task.title}」…\n\n支持 Markdown：# 标题、- 列表、- [ ] 待办、> 引用、\`代码\`、表格与链接。\n也可以直接粘贴图片。`
                  : "支持 Markdown：# 标题、- 列表、- [ ] 待办、> 引用、代码、表格与链接。也可以直接粘贴图片。"
              }
              aria-label="Markdown 编辑器"
              spellCheck="false"
            />
          ) : null}
          {mode !== "edit" ? (
            <article className="markdown-body note-window-preview">
              {content.trim() ? (
                <MarkdownNotePreview content={content} taskId={taskId ?? ""} />
              ) : (
                <div className="note-preview-empty">
                  <span className="empty-icon" aria-hidden="true">
                    <FileText size={24} strokeWidth={1.6} />
                  </span>
                  <h3>这页记录还是一张白纸</h3>
                  <p>在左边写下第一条 Markdown，这里会实时渲染出来。</p>
                </div>
              )}
            </article>
          ) : null}
        </div>
      )}

      <footer className="note-window-foot">
        <span className="note-path" title={filePath || "保存后生成文件路径"}>
          <FileText size={14} aria-hidden="true" />
          <code>{filePath || "正在确定文件位置…"}</code>
        </span>
        <span className="note-window-hint">
          {saving
            ? "保存中…"
            : dirty
              ? "内容会边写边保存"
              : "所有改动已写入文件"}
        </span>
        {errored ? (
          <button type="button" onClick={reload}>
            重新读取
          </button>
        ) : null}
      </footer>
    </div>
  );
}
