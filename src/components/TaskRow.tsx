import {
  AppWindow,
  Check,
  ChevronRight,
  Clock3,
  Flag,
  FolderOpen,
  Globe,
  ListTodo,
  NotebookPen,
  Pencil,
  Trash2,
} from "lucide-react";
import type { Task, TaskList } from "../domain/todo";

interface TaskRowProps {
  task: Task;
  list: TaskList | undefined;
  isActive: boolean;
  pending: boolean;
  index: number;
  onToggle: (task: Task) => void;
  onSelect: (taskId: string) => void;
  onEdit: (task: Task) => void;
  onDelete: (task: Task) => void;
}

export function TaskRow({
  task,
  list,
  isActive,
  pending,
  index,
  onToggle,
  onSelect,
  onEdit,
  onDelete,
}: TaskRowProps) {
  const stepsDone = task.steps.filter((step) => step.done).length;
  return (
    <article
      className={`task-row ${isActive ? "active" : ""} ${
        task.completed ? "completed" : ""
      } ${pending ? "pending" : ""}`}
      style={{ animationDelay: `${Math.min(index, 6) * 36}ms` }}
      aria-busy={pending}
    >
      <button
        type="button"
        className="task-toggle"
        aria-pressed={task.completed}
        aria-label={
          task.completed
            ? `将「${task.title}」移回待完成`
            : `完成「${task.title}」`
        }
        onClick={() => onToggle(task)}
        disabled={pending}
      >
        <Check size={14} strokeWidth={3} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="task-body"
        aria-pressed={isActive}
        onClick={() => onSelect(task.id)}
      >
        <span className="task-content">
          <span className="task-title-line">
            <span className="task-title">{task.title}</span>
            {isActive ? <span className="next-tag">下一件</span> : null}
            {task.priority === "high" && !task.completed ? (
              <span className="priority-tag">
                <Flag size={11} aria-hidden="true" />
                重要
              </span>
            ) : null}
          </span>
          <span className="task-meta">
            <span>
              <i
                className="list-dot"
                style={{ backgroundColor: list?.color ?? "var(--muted)" }}
                aria-hidden="true"
              />
              {list?.name ?? "未分类"}
            </span>
            {task.time ? (
              <span>
                <Clock3 size={13} aria-hidden="true" />
                {task.time}
                {task.endTime ? `–${task.endTime}` : ""}
              </span>
            ) : null}
            {task.steps.length > 0 ? (
              <span>
                <ListTodo size={13} aria-hidden="true" />
                {stepsDone}/{task.steps.length} 步
              </span>
            ) : null}
            {task.resources.length > 0 ? (
              <span className="task-resource-hint" title="已关联资源">
                {task.resources.some((resource) => resource.kind === "folder") ? (
                  <FolderOpen size={13} aria-hidden="true" />
                ) : null}
                {task.resources.some((resource) => resource.kind === "app") ? (
                  <AppWindow size={13} aria-hidden="true" />
                ) : null}
                {task.resources.some((resource) => resource.kind === "website") ? (
                  <Globe size={13} aria-hidden="true" />
                ) : null}
                {task.resources.length} 项资源
              </span>
            ) : null}
            <span className="task-note-hint">
              <NotebookPen size={13} aria-hidden="true" />
              记录
            </span>
          </span>
        </span>
        <ChevronRight className="task-arrow" size={17} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="task-edit"
        onClick={() => onEdit(task)}
        aria-label={`编辑任务「${task.title}」`}
        title="编辑任务"
      >
        <Pencil size={15} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="task-delete"
        onClick={() => onDelete(task)}
        aria-label={`删除任务「${task.title}」`}
        title="删除任务"
      >
        <Trash2 size={16} aria-hidden="true" />
      </button>
    </article>
  );
}
