import { AlertTriangle, LoaderCircle, Trash2, X } from "lucide-react";
import { useEffect } from "react";

interface DeleteConfirmDialogProps {
  eyebrow: string;
  title: string;
  description: string;
  confirmLabel: string;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export function DeleteConfirmDialog({
  eyebrow,
  title,
  description,
  confirmLabel,
  busy,
  error,
  onCancel,
  onConfirm,
}: DeleteConfirmDialogProps) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) onCancel();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [busy, onCancel]);

  return (
    <div
      className="delete-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) onCancel();
      }}
    >
      <section
        className="delete-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="delete-title"
        aria-describedby="delete-description"
      >
        <header>
          <span className="delete-icon" aria-hidden="true">
            <AlertTriangle size={21} />
          </span>
          <div>
            <span className="eyebrow">{eyebrow}</span>
            <h2 id="delete-title">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label="关闭删除确认"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <p id="delete-description">{description}</p>
        <div className="delete-warning">
          <Trash2 size={15} aria-hidden="true" />
          <span>删除后无法恢复；对应的 Markdown 文件也会从磁盘移除。</span>
        </div>
        {error ? (
          <div className="delete-error" role="alert">
            {error}
          </div>
        ) : null}
        <footer>
          <button type="button" onClick={onCancel} disabled={busy}>
            取消
          </button>
          <button
            type="button"
            className="delete-confirm"
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? (
              <LoaderCircle
                className="note-spinner"
                size={15}
                aria-hidden="true"
              />
            ) : (
              <Trash2 size={15} aria-hidden="true" />
            )}
            {busy ? "正在删除…" : confirmLabel}
          </button>
        </footer>
      </section>
    </div>
  );
}
