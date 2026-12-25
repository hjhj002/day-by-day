import { AppWindow, FolderOpen, Globe } from "lucide-react";
import type { Task, TaskResourceKind } from "../domain/todo";

export function appDisplayName(target: string) {
  const trimmed = target.replace(/\/+$/, "");
  const base = trimmed.split("/").pop() ?? trimmed;
  return base.replace(/\.app$/i, "") || trimmed;
}

interface TaskResourceButtonsProps {
  task: Task;
  onOpen: (task: Task, kind: TaskResourceKind) => void;
  className?: string;
}

export function TaskResourceButtons({
  task,
  onOpen,
  className,
}: TaskResourceButtonsProps) {
  if (!task.folderPath && !task.appTarget && !task.websiteUrl) return null;
  return (
    <div className={`task-resources ${className ?? ""}`} aria-label="关联资源">
      {task.folderPath ? (
        <button
          type="button"
          title={task.folderPath}
          onClick={() => onOpen(task, "folder")}
        >
          <FolderOpen size={14} aria-hidden="true" />
          文件夹
        </button>
      ) : null}
      {task.appTarget ? (
        <button
          type="button"
          title={task.appTarget}
          onClick={() => onOpen(task, "app")}
        >
          <AppWindow size={14} aria-hidden="true" />
          {appDisplayName(task.appTarget)}
        </button>
      ) : null}
      {task.websiteUrl ? (
        <button
          type="button"
          title={task.websiteUrl}
          onClick={() => onOpen(task, "website")}
        >
          <Globe size={14} aria-hidden="true" />
          网站
        </button>
      ) : null}
    </div>
  );
}
