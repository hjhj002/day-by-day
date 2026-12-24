import { Check, LoaderCircle, Pencil, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { TaskList } from "../domain/todo";

const COLORS = ["#78e5ad", "#f0c66d", "#7fb6e5", "#d4a0e8", "#ea9b82"];

interface EditListDialogProps {
  list: TaskList;
  onClose: () => void;
  onSave: (name: string, color: string) => Promise<string | null>;
}

export function EditListDialog({ list, onClose, onSave }: EditListDialogProps) {
  const [name, setName] = useState(list.name);
  const [color, setColor] = useState(list.color);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, saving]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    setError(null);
    const failure = await onSave(name.trim(), color);
    if (failure) {
      setError(failure);
      setSaving(false);
    }
  };

  return (
    <div
      className="storage-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="storage-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-list-title"
      >
        <header className="storage-head">
          <span className="storage-icon" aria-hidden="true">
            <Pencil size={21} />
          </span>
          <div>
            <span className="eyebrow">清单设置</span>
            <h2 id="edit-list-title">编辑清单</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="关闭清单编辑"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <form onSubmit={submit}>
          <p className="storage-description">
            修改名称时会同步重命名磁盘上的清单文件夹，已有 Markdown 记录不会失联。
          </p>
          <label className="storage-field">
            <span>清单名称</span>
            <div className="storage-input-row">
              <input
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setError(null);
                }}
                maxLength={12}
                disabled={saving}
                aria-label="清单名称"
                autoFocus
              />
            </div>
          </label>
          <div className="list-color-field">
            <span>标记颜色</span>
            <div>
              {COLORS.map((option) => (
                <button
                  type="button"
                  key={option}
                  className={color === option ? "active" : ""}
                  style={{ backgroundColor: option }}
                  onClick={() => setColor(option)}
                  disabled={saving}
                  aria-label={`选择颜色 ${option}`}
                  aria-pressed={color === option}
                >
                  {color === option ? <Check size={13} /> : null}
                </button>
              ))}
            </div>
          </div>
          {error ? (
            <div className="storage-error" role="alert">
              {error}
            </div>
          ) : null}
          <footer className="storage-actions">
            <button type="button" onClick={onClose} disabled={saving}>
              取消
            </button>
            <button
              type="submit"
              className="storage-confirm"
              disabled={saving || !name.trim()}
            >
              {saving ? (
                <LoaderCircle
                  className="note-spinner"
                  size={15}
                  aria-hidden="true"
                />
              ) : (
                <Check size={15} aria-hidden="true" />
              )}
              {saving ? "保存中…" : "保存修改"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
