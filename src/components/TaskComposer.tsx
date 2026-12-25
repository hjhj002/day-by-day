import { ArrowUpRight, Clock3, Link2, Plus } from "lucide-react";
import { useState } from "react";
import type { FormEvent, RefObject } from "react";
import { TIME_OPTIONS, type Priority, type TaskList } from "../domain/todo";
import { TaskResourceFields } from "./TaskResourceFields";

interface TaskComposerProps {
  title: string;
  onTitleChange: (value: string) => void;
  listId: string;
  onListChange: (value: string) => void;
  lists: TaskList[];
  lockedListId: string | null;
  time: string;
  onTimeChange: (value: string) => void;
  endTime: string;
  onEndTimeChange: (value: string) => void;
  priority: Priority;
  onPriorityChange: (value: Priority) => void;
  folderPath: string;
  onFolderPathChange: (value: string) => void;
  createFolder: boolean;
  onCreateFolderChange: (value: boolean) => void;
  appTarget: string;
  onAppTargetChange: (value: string) => void;
  websiteUrl: string;
  onWebsiteUrlChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
  submitting: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
}

export function TaskComposer({
  title,
  onTitleChange,
  listId,
  onListChange,
  lists,
  lockedListId,
  time,
  onTimeChange,
  endTime,
  onEndTimeChange,
  priority,
  onPriorityChange,
  folderPath,
  onFolderPathChange,
  createFolder,
  onCreateFolderChange,
  appTarget,
  onAppTargetChange,
  websiteUrl,
  onWebsiteUrlChange,
  onSubmit,
  onCancel,
  submitting,
  inputRef,
}: TaskComposerProps) {
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const hasResources = Boolean(
    folderPath.trim() ||
      appTarget.trim() ||
      websiteUrl.trim() ||
      createFolder,
  );
  return (
    <form className="task-composer" onSubmit={onSubmit}>
      <div className="composer-main">
        <span className="composer-plus" aria-hidden="true">
          <Plus size={18} />
        </span>
        <input
          ref={inputRef}
          value={title}
          onChange={(event) => onTitleChange(event.target.value)}
          placeholder="写下接下来想做的一件小事…"
          aria-label="任务名称"
          maxLength={60}
          disabled={submitting}
        />
        <button
          className="composer-submit"
          type="submit"
          disabled={submitting}
        >
          {submitting ? "保存中" : "添加"}
          <ArrowUpRight size={15} aria-hidden="true" />
        </button>
      </div>
      <div className="composer-options">
        <label>
          <span>清单</span>
          <select
            value={lockedListId ?? listId}
            onChange={(event) => onListChange(event.target.value)}
            disabled={Boolean(lockedListId) || submitting}
            aria-label="所属清单"
          >
            {lists.map((list) => (
              <option key={list.id} value={list.id}>
                {list.name}
              </option>
            ))}
          </select>
        </label>
        <div
          className="composer-time-range"
          role="group"
          aria-label="计划时间段"
        >
          <Clock3 size={14} aria-hidden="true" />
          <select
            value={time}
            onChange={(event) => {
              const next = event.target.value;
              onTimeChange(next);
              if (!next || (endTime && endTime <= next)) {
                onEndTimeChange("");
              }
            }}
            aria-label="开始时间"
            disabled={submitting}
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
            onChange={(event) => onEndTimeChange(event.target.value)}
            aria-label="结束时间"
            disabled={submitting || !time}
          >
            <option value="">不设结束</option>
            {TIME_OPTIONS.filter((option) => option > time).map((option) => (
              <option value={option} key={option}>
                {option}
              </option>
            ))}
          </select>
        </div>
        <label>
          <span>优先级</span>
          <select
            value={priority}
            onChange={(event) =>
              onPriorityChange(event.target.value as Priority)
            }
            aria-label="优先级"
            disabled={submitting}
          >
            <option value="low">普通</option>
            <option value="medium">关注</option>
            <option value="high">重要</option>
          </select>
        </label>
        <button
          type="button"
          className={`composer-resources-toggle ${
            resourcesOpen || hasResources ? "active" : ""
          }`}
          onClick={() => setResourcesOpen((open) => !open)}
          aria-expanded={resourcesOpen}
          disabled={submitting}
        >
          <Link2 size={13} aria-hidden="true" />
          关联资源
        </button>
        <button
          type="button"
          className="composer-cancel"
          onClick={onCancel}
          disabled={submitting}
        >
          取消
        </button>
      </div>
      {resourcesOpen ? (
        <div className="composer-resources">
          <TaskResourceFields
            folderPath={folderPath}
            onFolderPathChange={onFolderPathChange}
            createFolder={createFolder}
            onCreateFolderChange={onCreateFolderChange}
            appTarget={appTarget}
            onAppTargetChange={onAppTargetChange}
            websiteUrl={websiteUrl}
            onWebsiteUrlChange={onWebsiteUrlChange}
            folderNameHint={title}
            disabled={submitting}
          />
        </div>
      ) : null}
    </form>
  );
}
