import { Leaf } from "lucide-react";
import type { FormEvent, RefObject } from "react";
import type {
  Priority,
  StatusFilter,
  Task,
  TaskList,
} from "../domain/todo";
import { TaskComposer } from "./TaskComposer";
import { TaskRow } from "./TaskRow";

interface EmptyState {
  title: string;
  body: string;
  action: string;
  onAction: () => void;
}

interface TaskPanelProps {
  title: string;
  subtitle: string;
  tasks: Task[];
  lists: TaskList[];
  statusFilter: StatusFilter;
  filterCounts: Record<StatusFilter, number>;
  selectedTaskId: string | null;
  pending: Set<string>;
  emptyState: EmptyState;
  onStatusFilter: (filter: StatusFilter) => void;
  onSelectTask: (taskId: string) => void;
  onToggleTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
  composerOpen: boolean;
  composerTitle: string;
  onComposerTitle: (value: string) => void;
  composerListId: string;
  onComposerList: (value: string) => void;
  lockedListId: string | null;
  composerTime: string;
  onComposerTime: (value: string) => void;
  composerEndTime: string;
  onComposerEndTime: (value: string) => void;
  composerPriority: Priority;
  onComposerPriority: (value: Priority) => void;
  composerFolder: string;
  onComposerFolder: (value: string) => void;
  composerCreateFolder: boolean;
  onComposerCreateFolder: (value: boolean) => void;
  composerApp: string;
  onComposerApp: (value: string) => void;
  composerWebsite: string;
  onComposerWebsite: (value: string) => void;
  onSubmitTask: (event: FormEvent<HTMLFormElement>) => void;
  onCancelComposer: () => void;
  creatingTask: boolean;
  composerInputRef: RefObject<HTMLInputElement | null>;
}

export function TaskPanel({
  title,
  subtitle,
  tasks,
  lists,
  statusFilter,
  filterCounts,
  selectedTaskId,
  pending,
  emptyState,
  onStatusFilter,
  onSelectTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
  composerOpen,
  composerTitle,
  onComposerTitle,
  composerListId,
  onComposerList,
  lockedListId,
  composerTime,
  onComposerTime,
  composerEndTime,
  onComposerEndTime,
  composerPriority,
  onComposerPriority,
  composerFolder,
  onComposerFolder,
  composerCreateFolder,
  onComposerCreateFolder,
  composerApp,
  onComposerApp,
  composerWebsite,
  onComposerWebsite,
  onSubmitTask,
  onCancelComposer,
  creatingTask,
  composerInputRef,
}: TaskPanelProps) {
  return (
    <section className="task-panel" aria-labelledby="list-title">
      <div className="task-panel-head">
        <div>
          <h2 id="list-title">{title}</h2>
          <p>{subtitle}</p>
        </div>
        <div className="filter-tabs" aria-label="筛选任务状态">
          {(
            [
              ["all", "全部"],
              ["open", "待完成"],
              ["done", "已完成"],
            ] as Array<[StatusFilter, string]>
          ).map(([id, label]) => (
            <button
              type="button"
              key={id}
              className={statusFilter === id ? "active" : ""}
              aria-pressed={statusFilter === id}
              onClick={() => onStatusFilter(id)}
            >
              {label}
              <span>{filterCounts[id]}</span>
            </button>
          ))}
        </div>
      </div>

      {composerOpen ? (
        <TaskComposer
          title={composerTitle}
          onTitleChange={onComposerTitle}
          listId={composerListId}
          onListChange={onComposerList}
          lists={lists}
          lockedListId={lockedListId}
          time={composerTime}
          onTimeChange={onComposerTime}
          endTime={composerEndTime}
          onEndTimeChange={onComposerEndTime}
          priority={composerPriority}
          onPriorityChange={onComposerPriority}
          folderPath={composerFolder}
          onFolderPathChange={onComposerFolder}
          createFolder={composerCreateFolder}
          onCreateFolderChange={onComposerCreateFolder}
          appTarget={composerApp}
          onAppTargetChange={onComposerApp}
          websiteUrl={composerWebsite}
          onWebsiteUrlChange={onComposerWebsite}
          onSubmit={onSubmitTask}
          onCancel={onCancelComposer}
          submitting={creatingTask}
          inputRef={composerInputRef}
        />
      ) : null}

      <div className="task-list" aria-live="polite" aria-busy={creatingTask}>
        {tasks.length > 0 ? (
          tasks.map((task, index) => (
            <TaskRow
              key={task.id}
              task={task}
              list={lists.find((item) => item.id === task.listId)}
              isActive={task.id === selectedTaskId && !task.completed}
              pending={pending.has(`task:${task.id}`)}
              index={index}
              onToggle={onToggleTask}
              onSelect={onSelectTask}
              onEdit={onEditTask}
              onDelete={onDeleteTask}
            />
          ))
        ) : (
          <div className="empty-state">
            <span className="empty-icon" aria-hidden="true">
              <Leaf size={24} strokeWidth={1.6} />
            </span>
            <h3>{emptyState.title}</h3>
            <p>{emptyState.body}</p>
            <button type="button" onClick={emptyState.onAction}>
              {emptyState.action}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
