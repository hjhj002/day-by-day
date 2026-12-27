import {
  Archive,
  Check,
  CheckCircle2,
  NotebookPen,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { Task, TaskList } from "../domain/todo";
import { completedOnDay } from "../domain/todo";
import { useTodayKey } from "../hooks/useTodayKey";
import { WeekPanel } from "./WeekPanel";

interface CompletedWorkspaceProps {
  tasks: Task[];
  allTasks: Task[];
  lists: TaskList[];
  pending: Set<string>;
  todayTasks: Task[];
  completedToday: number;
  onOpenTask: (taskId: string) => void;
  onRestoreTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

function CompletedCard({
  task,
  list,
  pending,
  index,
  completedToday,
  onOpen,
  onRestore,
  onEdit,
  onDelete,
}: {
  task: Task;
  list: TaskList | undefined;
  pending: boolean;
  index: number;
  completedToday: boolean;
  onOpen: () => void;
  onRestore: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article
      className="completed-card"
      style={{ animationDelay: `${Math.min(index, 6) * 45}ms` }}
    >
      <div className="completed-stamp" aria-hidden="true">
        <Check size={16} strokeWidth={2.6} />
        <span>DONE</span>
      </div>
      <button type="button" className="completed-card-body" onClick={onOpen}>
        <span className="completed-card-label">
          <i
            className="list-dot"
            style={{ backgroundColor: list?.color ?? "var(--muted)" }}
            aria-hidden="true"
          />
          {list?.name ?? "未分类"}
          <em>{completedToday ? "今天收好" : "往期归档"}</em>
        </span>
        <strong>{task.title}</strong>
        {task.note ? <p>{task.note}</p> : <p className="quiet">没有留下说明，但完成本身已经算数。</p>}
        <span className="completed-card-note">
          <NotebookPen size={13} aria-hidden="true" />
          打开记录
        </span>
      </button>
      <div className="completed-card-actions">
        <button
          type="button"
          onClick={onRestore}
          disabled={pending}
          aria-label={`将「${task.title}」移回待完成`}
          title="移回待完成"
        >
          <RotateCcw size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`编辑任务「${task.title}」`}
          title="编辑"
        >
          <Pencil size={14} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`删除任务「${task.title}」`}
          title="删除"
        >
          <Trash2 size={14} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export function CompletedWorkspace({
  tasks,
  allTasks,
  lists,
  pending,
  todayTasks,
  completedToday,
  onOpenTask,
  onRestoreTask,
  onEditTask,
  onDeleteTask,
}: CompletedWorkspaceProps) {
  const todayKey = useTodayKey();
  const today = tasks.filter((task) => completedOnDay(task, todayKey));
  const archive = tasks.filter((task) => !completedOnDay(task, todayKey));
  const totalCompleted = allTasks.filter((task) => task.completed).length;
  const listCounts = lists
    .map((list) => ({
      ...list,
      count: tasks.filter((task) => task.listId === list.id).length,
    }))
    .filter((item) => item.count > 0)
    .sort((a, b) => b.count - a.count);
  const maxCount = Math.max(1, ...listCounts.map((item) => item.count));

  return (
    <>
      <div className="view-main completed-main">
        <section className="archive-hero">
          <div className="archive-seal" aria-hidden="true">
            <CheckCircle2 size={32} strokeWidth={1.5} />
            <span>已收好</span>
          </div>
          <div className="archive-copy">
            <span className="eyebrow">完成档案 · Archive</span>
            <h2>
              你已经收好了 <strong>{tasks.length}</strong> 件小事。
            </h2>
            <p>不必回头计算得失，这里只负责替你记住：这些事，你真的做到了。</p>
          </div>
          <div className="archive-count">
            <strong>{totalCompleted}</strong>
            <span>累计完成</span>
          </div>
        </section>

        <section className="archive-gallery" aria-labelledby="archive-title">
          <header className="archive-head">
            <div>
              <span className="eyebrow">成就墙</span>
              <h2 id="archive-title">每一张，都是做完的证据</h2>
            </div>
            <span>
              <Sparkles size={14} aria-hidden="true" />
              可随时移回待办
            </span>
          </header>
          {tasks.length > 0 ? (
            <>
              {today.length > 0 ? (
                <div className="archive-group">
                  <div className="archive-group-title">
                    <span>今天收好</span>
                    <small>{today.length} 件</small>
                  </div>
                  <div className="completed-grid">
                    {today.map((task, index) => (
                      <CompletedCard
                        key={task.id}
                        task={task}
                        list={lists.find((list) => list.id === task.listId)}
                        pending={pending.has(`task:${task.id}`)}
                        index={index}
                        completedToday
                        onOpen={() => onOpenTask(task.id)}
                        onRestore={() => onRestoreTask(task)}
                        onEdit={() => onEditTask(task)}
                        onDelete={() => onDeleteTask(task)}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
              {archive.length > 0 ? (
                <div className="archive-group">
                  <div className="archive-group-title">
                    <span>往期归档</span>
                    <small>{archive.length} 件</small>
                  </div>
                  <div className="completed-grid">
                    {archive.map((task, index) => (
                      <CompletedCard
                        key={task.id}
                        task={task}
                        list={lists.find((list) => list.id === task.listId)}
                        pending={pending.has(`task:${task.id}`)}
                        index={index + today.length}
                        completedToday={false}
                        onOpen={() => onOpenTask(task.id)}
                        onRestore={() => onRestoreTask(task)}
                        onEdit={() => onEditTask(task)}
                        onDelete={() => onDeleteTask(task)}
                      />
                    ))}
                  </div>
                </div>
              ) : null}
            </>
          ) : (
            <div className="view-empty">
              <span className="view-empty-icon" aria-hidden="true">
                <Archive size={25} />
              </span>
              <h3>档案册还在等第一张卡片</h3>
              <p>完成一件小事后，它会带着今天的日期被收进这里。</p>
            </div>
          )}
        </section>
      </div>

      <aside className="right-rail archive-rail" aria-label="完成足迹">
        <section className="archive-breakdown">
          <span className="eyebrow">完成足迹</span>
          <h3>你把时间花在了哪里</h3>
          {listCounts.length > 0 ? (
            <div className="archive-bars">
              {listCounts.map((item) => (
                <div className="archive-bar" key={item.id}>
                  <div>
                    <i style={{ backgroundColor: item.color }} aria-hidden="true" />
                    <span>{item.name}</span>
                    <strong>{item.count}</strong>
                  </div>
                  <span className="archive-bar-track">
                    <i
                      style={{
                        width: `${(item.count / maxCount) * 100}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="archive-breakdown-empty">完成第一件事后，这里会出现你的投入分布。</p>
          )}
        </section>
        <WeekPanel todayTasks={todayTasks} completedToday={completedToday} />
      </aside>
    </>
  );
}
