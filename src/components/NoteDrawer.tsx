import {
  AlertCircle,
  Check,
  Columns2,
  Eye,
  FileText,
  FolderOpen,
  ImagePlus,
  LoaderCircle,
  PencilLine,
  PictureInPicture2,
  Save,
  X,
} from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClipboardEvent } from "react";
import type { Task, TaskList, TaskResource } from "../domain/todo";
import { useTaskNote } from "../hooks/useTaskNote";
import { todoApi } from "../services/todoApi";
import {
  findPastedImageFile,
  ImageInsertButton,
  insertImageSnippet,
  MarkdownNotePreview,
} from "./NoteImages";
import { StorageLocationDialog } from "./StorageLocationDialog";
import { TaskResourceButtons } from "./TaskResourceButtons";

type NoteMode = "split" | "edit" | "preview";

interface NoteDrawerProps {
  task: Task;
  list: TaskList | null;
  onClose: () => void;
  onOpenResource: (task: Task, resource: TaskResource) => void;
}

export function NoteDrawer({
  task,
  list,
  onClose,
  onOpenResource,
}: NoteDrawerProps) {
  const [mode, setMode] = useState<NoteMode>("split");
  const [locationOpen, setLocationOpen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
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
  } = useTaskNote(task.id);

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

  useEffect(() => {
    setMode("split");
  }, [task.id]);

  useEffect(() => {
    if (mode !== "preview" && (phase === "ready" || phase === "saved")) {
      requestAnimationFrame(() => textareaRef.current?.focus());
    }
  }, [mode, phase, task.id]);

  const handleClose = useCallback(async () => {
    if (phase === "saving") return;
    if (dirty) {
      const saved = await saveCurrent();
      if (!saved) return;
    }
    onClose();
  }, [dirty, onClose, phase, saveCurrent]);

  const openLocationSettings = async () => {
    if (dirty) {
      const saved = await saveCurrent();
      if (!saved) return;
    }
    setLocationOpen(true);
  };

  const openInWindow = () => {
    if (dirty) void saveCurrent();
    void todoApi.openNoteWindow(task.id);
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "s") {
        event.preventDefault();
        void saveCurrent();
      }
      if (event.key === "Escape" && !event.isComposing) {
        event.preventDefault();
        void handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose, saveCurrent]);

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
    <>
      <div
        className="note-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) void handleClose();
        }}
      >
        <section
          className="note-drawer"
          role="dialog"
          aria-modal="true"
          aria-labelledby="note-title"
        >
          <header className="note-head">
            <div className="note-heading">
              <span className="eyebrow">任务记录 · Markdown</span>
              <h2 id="note-title">{task.title}</h2>
              <div className="note-context">
                <span>
                  <i
                    className="list-dot"
                    style={{ backgroundColor: list?.color ?? "var(--muted)" }}
                    aria-hidden="true"
                  />
                  {list?.name ?? "未分类"}
                </span>
                <span className="note-context-separator" aria-hidden="true">
                  ·
                </span>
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
            <button
              type="button"
              className="note-popout"
              onClick={openInWindow}
              disabled={loading || saving}
              title="在独立窗口中打开，边写边看"
              aria-label="在独立窗口中打开"
            >
              <PictureInPicture2 size={16} aria-hidden="true" />
              独立成窗
            </button>
            <button
              type="button"
              className="note-close"
              onClick={() => void handleClose()}
              aria-label="关闭任务记录"
              disabled={saving}
            >
              <X size={19} aria-hidden="true" />
            </button>
          </header>

          <TaskResourceButtons
            task={task}
            onOpen={onOpenResource}
            className="note-resources"
          />

          <div className="note-toolbar">
            <div className="note-toolbar-left">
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
              <ImageInsertButton
                onPickFile={(file) => void insertImageFile(file)}
                disabled={loading || saving}
              />
            </div>
            <span className="note-format">
              <FileText size={14} aria-hidden="true" />
              note.md
            </span>
          </div>

          {imageError ? (
            <div className="note-image-error" role="alert">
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

          <div className={`note-body note-body-${mode}`}>
            {loading ? (
              <div className="note-loading" aria-live="polite">
                <LoaderCircle
                  className="note-spinner"
                  size={22}
                  aria-hidden="true"
                />
                <span>正在打开这条任务的 Markdown 文件…</span>
              </div>
            ) : errored && !content && !filePath ? (
              <div className="note-error-state" role="alert">
                <span className="empty-icon" aria-hidden="true">
                  <AlertCircle size={24} />
                </span>
                <h3>暂时读不到这条记录</h3>
                <p>{error}</p>
                <button type="button" onClick={reload}>
                  重新读取
                </button>
              </div>
            ) : (
              <>
                {mode !== "preview" ? (
                  <textarea
                    ref={textareaRef}
                    className="note-editor"
                    value={content}
                    onChange={(event) => updateContent(event.target.value)}
                    onPaste={handlePaste}
                    placeholder={`从这里开始记录「${task.title}」…\n\n支持 Markdown：# 标题、- 列表、- [ ] 待办、> 引用、\`代码\`、表格与链接。\n也可以直接粘贴图片。`}
                    aria-label={`${task.title}的 Markdown 记录`}
                    spellCheck="false"
                  />
                ) : null}
                {mode !== "edit" ? (
                  <article className="markdown-body note-live-preview">
                    <MarkdownNotePreview content={content} taskId={task.id} />
                  </article>
                ) : null}
              </>
            )}
          </div>

          {errored && (content || filePath) ? (
            <div className="note-error-bar" role="alert">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{error}</span>
              <button type="button" onClick={() => void saveCurrent()}>
                重试保存
              </button>
            </div>
          ) : null}

          <footer className="note-footer">
            <div className="note-path" title={filePath || "保存后生成文件路径"}>
              <FolderOpen size={15} aria-hidden="true" />
              <span>保存位置</span>
              <code>{filePath || "正在确定文件夹…"}</code>
            </div>
            <div className="note-actions">
              <button
                type="button"
                className="note-location"
                onClick={() => void openLocationSettings()}
                disabled={loading || saving}
              >
                <FolderOpen size={15} aria-hidden="true" />
                更改位置
              </button>
              <button
                type="button"
                className="note-save"
                onClick={() => void saveCurrent()}
                disabled={!dirty || loading || saving}
              >
                {saving ? (
                  <LoaderCircle
                    className="note-spinner"
                    size={15}
                    aria-hidden="true"
                  />
                ) : (
                  <Save size={15} aria-hidden="true" />
                )}
                {saving ? "保存中" : "保存"}
              </button>
            </div>
          </footer>
        </section>
      </div>
      {locationOpen ? (
        <StorageLocationDialog
          onClose={() => setLocationOpen(false)}
          onUpdated={() => {
            setLocationOpen(false);
            reload();
          }}
        />
      ) : null}
    </>
  );
}
