import { Check, Clock3, LoaderCircle, Pencil, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  TIME_OPTIONS,
  type Priority,
  type Task,
  type TaskList,
  type UpdateTaskInput,
  type When,
} from "../domain/todo";
import { TaskResourceFields } from "./TaskResourceFields";

const WHEN_OPTIONS: Array<[When, string]> = [
  ["today", "今天"],
  ["tomorrow", "明天"],
  ["later", "以后"],
  ["inbox", "收集箱"],
];

type EditableTaskInput = Omit<UpdateTaskInput, "taskId">;

interface EditTaskDialogProps {
  task: Task;
  lists: TaskList[];
  onClose: () => void;
  onSave: (input: EditableTaskInput) => Promise<string | null>;
}

export function EditTaskDialog({
  task,
  lists,
  onClose,
  onSave,
}: EditTaskDialogProps) {
  const [title, setTitle] = useState(task.title);
  const [listId, setListId] = useState(task.listId);
  const [when, setWhen] = useState<When>(task.when);
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [time, setTime] = useState(task.time ?? "");
  const [endTime, setEndTime] = useState(task.endTime ?? "");
  const [folderPath, setFolderPath] = useState(task.folderPath ?? "");
  const [appTarget, setAppTarget] = useState(task.appTarget ?? "");
  const [websiteUrl, setWebsiteUrl] = useState(task.websiteUrl ?? "");
  const [createFolder, setCreateFolder] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const whenOptions: Array<[When, string]> =
    task.when === "past" ? [...WHEN_OPTIONS, ["past", "往期"]] : WHEN_OPTIONS;

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose, saving]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    setError(null);
    const failure = await onSave({
      title: title.trim(),
      listId,
      when,
      priority,
      time: time || null,
      endTime: time ? endTime || null : null,
      folderPath: folderPath.trim() || null,
      appTarget: appTarget.trim() || null,
      websiteUrl: websiteUrl.trim() || null,
      createFolder,
    });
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
        aria-labelledby="edit-task-title"
      >
        <header className="storage-head">
          <span className="storage-icon" aria-hidden="true">
            <Pencil size={21} />
          </span>
          <div>
            <span className="eyebrow">任务设置</span>
            <h2 id="edit-task-title">编辑任务</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="关闭任务编辑"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <form onSubmit={submit}>
          <p className="storage-description">
            修改后任务会立刻更新；改名或更换清单时，对应的 Markdown 记录文件夹会一并移动。
          </p>
          <label className="storage-field">
            <span>任务名称</span>
            <div className="storage-input-row">
              <input
                value={title}
                onChange={(event) => {
                  setTitle(event.target.value);
                  setError(null);
                }}
                maxLength={60}
                disabled={saving}
                aria-label="任务名称"
                autoFocus
              />
            </div>
          </label>
          <div className="edit-task-grid">
            <label>
              <span>所属清单</span>
              <select
                value={listId}
                onChange={(event) => setListId(event.target.value)}
                disabled={saving}
                aria-label="所属清单"
              >
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>日期</span>
              <select
                value={when}
                onChange={(event) => setWhen(event.target.value as When)}
                disabled={saving}
                aria-label="日期"
              >
                {whenOptions.map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>优先级</span>
              <select
                value={priority}
                onChange={(event) =>
                  setPriority(event.target.value as Priority)
                }
                disabled={saving}
                aria-label="优先级"
              >
                <option value="low">普通</option>
                <option value="medium">关注</option>
                <option value="high">重要</option>
              </select>
            </label>
            <div className="edit-task-field">
              <span>计划时间段</span>
              <div
                className="edit-task-time"
                role="group"
                aria-label="计划时间段"
              >
                <Clock3 size={14} aria-hidden="true" />
                <select
                  value={time}
                  onChange={(event) => {
                    const next = event.target.value;
                    setTime(next);
                    if (!next || (endTime && endTime <= next)) {
                      setEndTime("");
                    }
                  }}
                  aria-label="开始时间"
                  disabled={saving}
                >
                  <option value="">不设时间</option>
                  {TIME_OPTIONS.map((option) => (
                    <option value={option} key={option}>
                      {option}
                    </option>
                  ))}
                </select>
                <span aria-hidden="true">至</span>
                <select
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  aria-label="结束时间"
                  disabled={saving || !time}
                >
                  <option value="">不设结束</option>
                  {TIME_OPTIONS.filter((option) => option > time).map(
                    (option) => (
                      <option value={option} key={option}>
                        {option}
                      </option>
                    ),
                  )}
                </select>
              </div>
            </div>
          </div>
          <div className="edit-task-resources">
            <div className="edit-task-section-head">
              <span>关联资源</span>
              <small>可选，保存后可在专注面板或任务记录中一键打开</small>
            </div>
            <TaskResourceFields
              folderPath={folderPath}
              onFolderPathChange={setFolderPath}
              createFolder={createFolder}
              onCreateFolderChange={setCreateFolder}
              appTarget={appTarget}
              onAppTargetChange={setAppTarget}
              websiteUrl={websiteUrl}
              onWebsiteUrlChange={setWebsiteUrl}
              folderNameHint={title}
              disabled={saving}
              onEdit={() => setError(null)}
            />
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
              disabled={saving || !title.trim()}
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
