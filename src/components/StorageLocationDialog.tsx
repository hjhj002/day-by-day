import { open } from "@tauri-apps/plugin-dialog";
import {
  AlertCircle,
  ArrowRight,
  FolderOpen,
  LoaderCircle,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { StorageSettings } from "../domain/todo";
import { todoApi } from "../services/todoApi";

interface StorageLocationDialogProps {
  onClose: () => void;
  onUpdated: (settings: StorageSettings, movedFiles: number) => void;
}

function messageFrom(error: unknown) {
  if (error instanceof Error) return error.message;
  return "存放位置没有更新，请稍后再试";
}

export function StorageLocationDialog({
  onClose,
  onUpdated,
}: StorageLocationDialogProps) {
  const [path, setPath] = useState("");
  const [currentPath, setCurrentPath] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [migrate, setMigrate] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const nativePicker = "__TAURI_INTERNALS__" in window;

  useEffect(() => {
    let active = true;
    void todoApi
      .getStorageSettings()
      .then((settings) => {
        if (!active) return;
        setPath(settings.vaultDir);
        setCurrentPath(settings.vaultDir);
        setLoading(false);
      })
      .catch((caught: unknown) => {
        if (!active) return;
        setError(messageFrom(caught));
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, saving]);

  const chooseFolder = async () => {
    if (!nativePicker || saving) return;
    try {
      const selected = await open({
        directory: true,
        multiple: false,
        title: "选择 Day by Day 记录文件夹",
        defaultPath: path || undefined,
      });
      if (typeof selected === "string") {
        setPath(selected);
        setError(null);
      }
    } catch (caught) {
      setError(messageFrom(caught));
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!path.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      const result = await todoApi.updateStorageLocation({
        vaultDir: path.trim(),
        migrateExisting: migrate,
      });
      onUpdated(
        { vaultDir: result.vaultDir, usesDefault: false },
        result.movedFiles,
      );
    } catch (caught) {
      setError(messageFrom(caught));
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
        aria-labelledby="storage-title"
      >
        <header className="storage-head">
          <span className="storage-icon" aria-hidden="true">
            <FolderOpen size={21} />
          </span>
          <div>
            <span className="eyebrow">本地文件</span>
            <h2 id="storage-title">更改文件存放位置</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="关闭存放位置设置"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <form onSubmit={submit}>
          <p className="storage-description">
            每条任务仍按“清单 / 任务 / note.md”归档。新位置会保存到数据库，重启应用后继续生效。
          </p>

          <label className="storage-field">
            <span>新的存放位置</span>
            <div className="storage-input-row">
              <input
                value={path}
                onChange={(event) => {
                  setPath(event.target.value);
                  setError(null);
                }}
                placeholder="~/Documents/Day by Day"
                aria-label="新的文件存放位置"
                disabled={loading || saving}
                autoFocus
              />
              {nativePicker ? (
                <button
                  type="button"
                  onClick={() => void chooseFolder()}
                  disabled={loading || saving}
                >
                  <FolderOpen size={15} aria-hidden="true" />
                  选择文件夹
                </button>
              ) : null}
            </div>
          </label>

          {!nativePicker ? (
            <p className="storage-browser-hint">
              浏览器预览模式可手动填写绝对路径；桌面应用会提供原生文件夹选择器。
            </p>
          ) : null}

          <div className="storage-current">
            <span>当前位置</span>
            <code title={currentPath}>
              {loading ? "正在读取…" : currentPath || "读取失败"}
            </code>
          </div>

          <label className="storage-migrate">
            <input
              type="checkbox"
              checked={migrate}
              onChange={(event) => setMigrate(event.target.checked)}
              disabled={saving}
            />
            <span className="storage-check" aria-hidden="true" />
            <span>
              <strong>将已有 Markdown 记录移到新位置</strong>
              <small>
                只移动应用生成的 note.md；目标存在内容不同的同名文件时会停止并保留原文件。
              </small>
            </span>
          </label>

          {error ? (
            <div className="storage-error" role="alert">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{error}</span>
            </div>
          ) : null}

          <footer className="storage-actions">
            <button type="button" onClick={onClose} disabled={saving}>
              取消
            </button>
            <button
              type="submit"
              className="storage-confirm"
              disabled={loading || saving || !path.trim()}
            >
              {saving ? (
                <LoaderCircle
                  className="note-spinner"
                  size={15}
                  aria-hidden="true"
                />
              ) : (
                <ArrowRight size={15} aria-hidden="true" />
              )}
              {saving ? "正在更新…" : migrate ? "迁移并更改位置" : "仅更改位置"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
