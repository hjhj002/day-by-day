import { FileText, ImageOff, ImagePlus, LoaderCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { ClipboardEvent } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { todoApi } from "../services/todoApi";

/**
 * 任务记录里的图片支持：
 * - 粘贴（或通过按钮选择）的图片保存到任务记录目录的 images 文件夹，
 *   Markdown 里只引用相对路径 images/xxx.png；
 * - 预览时相对路径的图片经后端读取，按 data URI 渲染（带会话级缓存）。
 */

const imageCache = new Map<string, string>();

function imageNameFromSrc(src: string): string {
  const normalized = src.replace(/\\/g, "/");
  const parts = normalized.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? normalized;
}

type ImageResolve =
  | { status: "loading"; name: string; key: string }
  | { status: "ready"; uri: string }
  | { status: "missing"; name: string };

function useResolvedImageSrc(taskId: string, src?: string): ImageResolve {
  const [state, setState] = useState<ImageResolve>(() => {
    if (!src) return { status: "missing", name: "" };
    const name = imageNameFromSrc(src);
    const key = `${taskId}:${name}`;
    const cached = imageCache.get(key);
    return cached
      ? { status: "ready", uri: cached }
      : { status: "loading", name, key };
  });

  useEffect(() => {
    if (state.status !== "loading") return;
    let cancelled = false;
    void todoApi
      .getTaskImage(taskId, state.name)
      .then((image) => {
        const uri = `data:${image.mime};base64,${image.dataBase64}`;
        imageCache.set(state.key, uri);
        if (!cancelled) setState({ status: "ready", uri });
      })
      .catch(() => {
        if (!cancelled) setState({ status: "missing", name: state.name });
      });
    return () => {
      cancelled = true;
    };
  }, [state, taskId]);

  return state;
}

function NoteImage({
  src,
  alt,
  taskId,
}: {
  src?: string;
  alt?: string;
  taskId: string;
}) {
  const resolved = useResolvedImageSrc(taskId, src);
  if (!src) return null;
  // data URI 与网络图片直接渲染，只有相对路径需要从任务目录读取。
  if (src.startsWith("data:") || /^https?:\/\//i.test(src)) {
    return <img className="note-image" src={src} alt={alt ?? ""} loading="lazy" />;
  }
  if (resolved.status === "ready") {
    return (
      <img
        className="note-image"
        src={resolved.uri}
        alt={alt ?? ""}
        loading="lazy"
      />
    );
  }
  return (
    <span
      className={`note-image-fallback ${
        resolved.status === "loading" ? "loading" : "missing"
      }`}
    >
      {resolved.status === "loading" ? (
        <>
          <LoaderCircle className="note-spinner" size={15} aria-hidden="true" />
          正在读取图片…
        </>
      ) : (
        <>
          <ImageOff size={15} aria-hidden="true" />
          图片无法显示（{resolved.name}）
        </>
      )}
    </span>
  );
}

export function MarkdownNotePreview({
  content,
  taskId,
}: {
  content: string;
  taskId: string;
}) {
  if (!content.trim()) {
    return (
      <div className="note-preview-empty">
        <span className="empty-icon" aria-hidden="true">
          <FileText size={24} strokeWidth={1.6} />
        </span>
        <h3>这页记录还是一张白纸</h3>
        <p>在左边写下第一条 Markdown，或直接粘贴一张图片，这里会实时渲染出来。</p>
      </div>
    );
  }
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        img: ({ src, alt }) => (
          <NoteImage key={src} src={src} alt={alt} taskId={taskId} />
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
}

/** 从粘贴事件里找出图片文件（截图、复制的图片等）；没有图片时返回 null。 */
export function findPastedImageFile(
  event: ClipboardEvent<HTMLTextAreaElement>,
): File | null {
  const files = event.clipboardData?.files;
  if (files) {
    for (const file of Array.from(files)) {
      if (file.type.startsWith("image/")) return file;
    }
  }
  const items = event.clipboardData?.items;
  if (items) {
    for (const item of Array.from(items)) {
      if (item.kind === "file" && item.type.startsWith("image/")) {
        const file = item.getAsFile();
        if (file) return file;
      }
    }
  }
  return null;
}

/**
 * 把图片引用插入编辑器：优先插入光标位置；编辑器不可用（纯预览模式）时追加到末尾。
 */
export function insertImageSnippet(
  textarea: HTMLTextAreaElement | null,
  snippet: string,
  content: string,
  updateContent: (value: string) => void,
) {
  if (!textarea) {
    updateContent(`${content.trimEnd()}\n\n${snippet}\n`);
    return;
  }
  const start = textarea.selectionStart ?? content.length;
  const end = textarea.selectionEnd ?? start;
  const before = content.slice(0, start);
  const after = content.slice(end);
  const lead = before && !before.endsWith("\n") ? "\n" : "";
  const insert = `${lead}${snippet}\n`;
  updateContent(before + insert + after);
  const caret = start + insert.length;
  requestAnimationFrame(() => {
    textarea.focus();
    textarea.setSelectionRange(caret, caret);
  });
}

export function ImageInsertButton({
  onPickFile,
  disabled,
}: {
  onPickFile: (file: File) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        className="note-insert-image"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        title="插入图片（也可以直接粘贴）"
        aria-label="插入图片"
      >
        <ImagePlus size={15} aria-hidden="true" />
      </button>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp"
        className="note-image-file-input"
        onChange={(event) => {
          const file = event.target.files?.[0] ?? null;
          event.target.value = "";
          if (file) onPickFile(file);
        }}
      />
    </>
  );
}
