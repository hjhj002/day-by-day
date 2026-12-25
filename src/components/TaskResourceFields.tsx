import { open as openDialog } from "@tauri-apps/plugin-dialog";
import { AppWindow, FolderOpen, Globe, Plus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { ApplicationInfo, TaskResourceInput, TaskResourceKind } from "../domain/todo";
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

const KIND_OPTIONS: Array<[TaskResourceKind, string]> = [
  ["folder", "文件夹"],
  ["app", "软件"],
  ["website", "网站"],
];

function displayName(resource: TaskResourceInput) {
  if (resource.kind === "app") return appDisplayName(resource.target);
  if (resource.kind === "website") {
    try {
      return new URL(resource.target).host;
    } catch {
      return resource.target;
    }
  }
  const trimmed = resource.target.replace(/\/+$/, "");
  return trimmed.split("/").pop() || trimmed;
}

function kindLabel(kind: TaskResourceKind) {
  return KIND_OPTIONS.find(([id]) => id === kind)?.[1] ?? kind;
}

interface TaskResourceFieldsProps {
  resources: TaskResourceInput[];
  onResourcesChange: (resources: TaskResourceInput[]) => void;
  createFolder: boolean;
  onCreateFolderChange: (value: boolean) => void;
  folderNameHint: string;
  disabled?: boolean;
  onEdit?: () => void;
}

export function TaskResourceFields({
  resources,
  onResourcesChange,
  createFolder,
  onCreateFolderChange,
  folderNameHint,
  disabled,
  onEdit,
}: TaskResourceFieldsProps) {
  const [vaultDir, setVaultDir] = useState("~/Documents/Day by Day");
  const [applications, setApplications] = useState<ApplicationInfo[]>([]);
  const [draftKind, setDraftKind] = useState<TaskResourceKind>("folder");
  const [draftTarget, setDraftTarget] = useState("");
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

  const appOptions = useMemo(
    () =>
      applications
        .map((app) => ({ value: app.path, label: app.name }))
        .filter(
          (option) =>
            !resources.some(
              (resource) =>
                resource.kind === "app" && resource.target === option.value,
            ),
        ),
    [applications, resources],
  );

  const addResource = (kind: TaskResourceKind, target: string) => {
    const trimmed = target.trim();
    if (!trimmed) return;
    const exists = resources.some(
      (resource) => resource.kind === kind && resource.target === trimmed,
    );
    if (exists) return;
    onResourcesChange([...resources, { kind, target: trimmed }]);
    setDraftTarget("");
    onEdit?.();
  };

  const removeResource = (index: number) => {
    onResourcesChange(resources.filter((_, position) => position !== index));
    onEdit?.();
  };

  const pickApplications = async () => {
    if (!isTauri) return;
    try {
      const selected = await openDialog({
        directory: false,
        multiple: true,
        title: "选择要关联的软件（可多选）",
        defaultPath: "/Applications",
      });
      const paths = Array.isArray(selected) ? selected : selected ? [selected] : [];
      for (const path of paths) {
        if (typeof path === "string" && path) addResource("app", path);
      }
    } catch {
      // The user closed the picker or it is unavailable.
    }
  };

  const pickFolders = async () => {
    if (!isTauri) return;
    try {
      const selected = await openDialog({
        directory: true,
        multiple: true,
        title: "选择要关联的文件夹（可多选）",
        defaultPath:
          resources.find((resource) => resource.kind === "folder")?.target ||
          undefined,
      });
      const paths = Array.isArray(selected) ? selected : selected ? [selected] : [];
      for (const path of paths) {
        if (typeof path === "string" && path) addResource("folder", path);
      }
    } catch {
      // The user closed the picker or it is unavailable.
    }
  };

  const toggleCreateFolder = (checked: boolean) => {
    onCreateFolderChange(checked);
    onEdit?.();
    if (
      checked &&
      !resources.some((resource) => resource.kind === "folder")
    ) {
      const base = vaultDir.replace(/\/+$/, "");
      setDraftKind("folder");
      setDraftTarget(`${base}/${safeFolderName(folderNameHint.trim())}`);
    }
  };

  const submitDraft = () => {
    if (draftTarget.trim()) addResource(draftKind, draftTarget);
  };

  return (
    <>
      <div className="resource-list" aria-label="已关联的资源">
        {resources.length === 0 ? (
          <p className="resource-empty">还没有关联资源，可以在下方添加多个。</p>
        ) : (
          resources.map((resource, index) => (
            <div className="resource-chip" key={`${resource.kind}:${resource.target}`}>
              <span
                className={`resource-chip-icon resource-kind-${resource.kind}`}
                aria-hidden="true"
              >
                {resource.kind === "folder" ? (
                  <FolderOpen size={13} />
                ) : resource.kind === "app" ? (
                  <AppWindow size={13} />
                ) : (
                  <Globe size={13} />
                )}
              </span>
              <span className="resource-chip-copy">
                <strong>{displayName(resource)}</strong>
                <small title={resource.target}>{resource.target}</small>
              </span>
              <span className="resource-chip-kind">{kindLabel(resource.kind)}</span>
              <button
                type="button"
                onClick={() => removeResource(index)}
                disabled={disabled}
                aria-label={`移除${kindLabel(resource.kind)}「${displayName(resource)}」`}
                title="移除"
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          ))
        )}
      </div>

      <div className="resource-add-row">
        <select
          value={draftKind}
          onChange={(event) =>
            setDraftKind(event.target.value as TaskResourceKind)
          }
          aria-label="资源类型"
          disabled={disabled}
        >
          {KIND_OPTIONS.map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
        <input
          value={draftTarget}
          onChange={(event) => setDraftTarget(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              submitDraft();
            }
          }}
          placeholder={
            draftKind === "folder"
              ? "~/Documents/项目资料 或绝对路径"
              : draftKind === "app"
                ? "选择或输入软件路径"
                : "example.com"
          }
          aria-label="资源路径"
          disabled={disabled}
          list={
            draftKind === "app" && appOptions.length > 0
              ? "task-resource-app-suggestions"
              : undefined
          }
        />
        {draftKind === "app" && appOptions.length > 0 ? (
          <datalist id="task-resource-app-suggestions">
            {appOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </datalist>
        ) : null}
        {isTauri && draftKind === "folder" ? (
          <button
            type="button"
            onClick={() => void pickFolders()}
            disabled={disabled}
            title="从磁盘选择多个文件夹"
          >
            选择
          </button>
        ) : null}
        {isTauri && draftKind === "app" ? (
          <button
            type="button"
            onClick={() => void pickApplications()}
            disabled={disabled}
            title="从磁盘选择多个软件"
          >
            选择
          </button>
        ) : null}
        <button
          type="button"
          className="resource-add"
          onClick={submitDraft}
          disabled={disabled || !draftTarget.trim()}
        >
          <Plus size={13} aria-hidden="true" />
          添加
        </button>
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
    </>
  );
}
