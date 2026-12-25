import { AppWindow, FolderOpen, Globe } from "lucide-react";
import type { Task, TaskResource } from "../domain/todo";

export function appDisplayName(target: string) {
  const trimmed = target.replace(/\/+$/, "");
  const base = trimmed.split("/").pop() ?? trimmed;
  return base.replace(/\.app$/i, "") || trimmed;
}

function resourceDisplayName(resource: TaskResource) {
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

interface TaskResourceButtonsProps {
  task: Task;
  onOpen: (task: Task, resource: TaskResource) => void;
  className?: string;
}

export function TaskResourceButtons({
  task,
  onOpen,
  className,
}: TaskResourceButtonsProps) {
  if (task.resources.length === 0) return null;
  return (
    <div className={`task-resources ${className ?? ""}`} aria-label="关联资源">
      {task.resources.map((resource) => {
        const icon =
          resource.kind === "folder" ? (
            <FolderOpen size={14} aria-hidden="true" />
          ) : resource.kind === "app" ? (
            <AppWindow size={14} aria-hidden="true" />
          ) : (
            <Globe size={14} aria-hidden="true" />
          );
        const label =
          resource.kind === "folder"
            ? "文件夹"
            : resource.kind === "app"
              ? "软件"
              : "网站";
        return (
          <button
            key={resource.id}
            type="button"
            title={`${label}：${resource.target}`}
            onClick={() => onOpen(task, resource)}
          >
            {icon}
            {resourceDisplayName(resource)}
          </button>
        );
      })}
    </div>
  );
}
