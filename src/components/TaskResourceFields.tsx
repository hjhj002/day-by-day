import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { useEffect, useMemo, useState } from "react";
import type { ApplicationInfo } from "../domain/todo";
import { todoApi } from "../services/todoApi";
import { appDisplayName } from "./TaskResourceButtons";

function safeFolderName(value: string) {
  const cleaned = Array.from(value)
    .map((character) =>
      character.charCodeAt(0) < 32 || /[/\\:*?"<>|]/.test(character)
        ? "-"
        : character,
    )
    .join("")
    .replace(/^[.\-\s]+|[.\-\s]+$/g, "")
    .trim();
  if (!cleaned || !/[A-Za-z0-9\u4e00-\u9fff]/.test(cleaned)) return "新任务";
  return cleaned.slice(0, 48);
}

interface TaskResourceFieldsProps {
  folderPath: string;
  onFolderPathChange: (value: string) => void;
  createFolder: boolean;
  onCreateFolderChange: (value: boolean) => void;
  appTarget: string;
  onAppTargetChange: (value: string) => void;
  websiteUrl: string;
  onWebsiteUrlChange: (value: string) => void;
  folderNameHint: string;
  disabled?: boolean;
  onEdit?: () => void;
}

export function TaskResourceFields({
  folderPath,
  onFolderPathChange,
  createFolder,
  onCreateFolderChange,
  appTarget,
  onAppTargetChange,
  websiteUrl,
  onWebsiteUrlChange,
  folderNameHint,
  disabled,
  onEdit,
}: TaskResourceFieldsProps) {
  const [vaultDir, setVaultDir] = useState("~/Documents/Day by Day");
  const [applications, setApplications] = useState<ApplicationInfo[]>([]);
  const isTauri =
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

  useEffect(() => {
    let cancelled = false;
    void todoApi
      .getStorageSettings()
      .then((settings) => {
        if (!cancelled) setVaultDir(settings.vaultDir);
      })
      .catch(() => undefined);
    void todoApi
      .listApplications()
      .then((items) => {
        if (!cancelled) setApplications(items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const appOptions = useMemo(() => {
    const options = applications.map((app) => ({
      value: app.path,
      label: app.name,
    }));
    if (appTarget && !options.some((option) => option.value === appTarget)) {
      options.unshift({ value: appTarget, label: appDisplayName(appTarget) });
    }
    return options;
  }, [applications, appTarget]);

  const pickApplication = async () => {
    if (!isTauri) return;
    try {
      const selected = await openDialog({
        directory: false,
        multiple: false,
        title: "选择要关联的软件",
        defaultPath: "/Applications",
      });
      if (typeof selected === "string" && selected) {
        onAppTargetChange(selected);
        onEdit?.();
      }
    } catch {
      // The user closed the picker or it is unavailable.
    }
  };

  const pickFolder = async () => {
    if (!isTauri) return;
    try {
      const selected = await openDialog({
        directory: true,
        multiple: false,
        title: "选择要关联的文件夹",
        defaultPath: folderPath.trim() || undefined,
      });
      if (typeof selected === "string" && selected) {
        onFolderPathChange(selected);
        onCreateFolderChange(false);
        onEdit?.();
      }
    } catch {
      // The user closed the picker or it is unavailable.
    }
  };

  const toggleCreateFolder = (checked: boolean) => {
    onCreateFolderChange(checked);
    onEdit?.();
    if (checked && !folderPath.trim()) {
      const base = vaultDir.replace(/\/+$/, "");
      onFolderPathChange(`${base}/${safeFolderName(folderNameHint.trim())}`);
    }
  };

  return (
    <>
      <div className="edit-task-field">
        <span>关联文件夹</span>
        <div className="storage-input-row">
          <input
            value={folderPath}
            onChange={(event) => {
              onFolderPathChange(event.target.value);
              onEdit?.();
            }}
            placeholder="~/Documents/项目资料 或绝对路径"
            aria-label="关联文件夹"
            disabled={disabled}
          />
          {isTauri ? (
            <button
              type="button"
              onClick={() => void pickFolder()}
              disabled={disabled}
            >
              选择
            </button>
          ) : null}
        </div>
        <label className="edit-task-checkbox">
          <input
            type="checkbox"
            checked={createFolder}
            onChange={(event) => toggleCreateFolder(event.target.checked)}
            disabled={disabled}
          />
          <span>创建新文件夹（文件夹不存在时自动创建）</span>
        </label>
      </div>
      <div className="edit-task-grid edit-task-grid-tight">
        <label>
          <span>关联软件</span>
          <div className="app-picker">
            <select
              value={appTarget}
              onChange={(event) => {
                onAppTargetChange(event.target.value);
                onEdit?.();
              }}
              aria-label="关联软件"
              disabled={disabled}
            >
              <option value="">不关联软件</option>
              {appOptions.map((app) => (
                <option key={app.value} value={app.value}>
                  {app.label}
                </option>
              ))}
            </select>
            {isTauri ? (
              <button
                type="button"
                onClick={() => void pickApplication()}
                disabled={disabled}
                aria-label="从磁盘选择其他应用"
                title="从磁盘选择其他应用"
              >
                其他…
              </button>
            ) : null}
          </div>
        </label>
        <label>
          <span>关联网站</span>
          <input
            value={websiteUrl}
            onChange={(event) => {
              onWebsiteUrlChange(event.target.value);
              onEdit?.();
            }}
            placeholder="https://example.com"
            aria-label="关联网站"
            maxLength={2048}
            disabled={disabled}
          />
        </label>
      </div>
    </>
  );
}
