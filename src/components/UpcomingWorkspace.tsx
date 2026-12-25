import {
  ArrowRight,
  CalendarRange,
  Check,
  Clock3,
  Flag,
  NotebookPen,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import type { Task, TaskList } from "../domain/todo";

interface UpcomingWorkspaceProps {
  tasks: Task[];
  lists: TaskList[];
  pending: Set<string>;
  emptyTitle: string;
  emptyBody: string;
  onOpenTask: (taskId: string) => void;
  onToggleTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

function relativeDay(offset: number, withWeekday = true) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const weekdays = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return withWeekday
    ? `${date.getMonth() + 1}月${date.getDate()}日 · ${weekdays[date.getDay()]}`
    : `${date.getMonth() + 1}月${date.getDate()}日`;
}

function UpcomingCard({
  task,
  list,
  pending,
  onOpen,
  onToggle,
  onEdit,
  onDelete,
}: {
  task: Task;
  list: TaskList | undefined;
  pending: boolean;
  onOpen: () => void;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <article className={`upcoming-card ${task.priority === "high" ? "important" : ""}`}>
      <div className="upcoming-time">
        <Clock3 size={14} aria-hidden="true" />
        <strong>{task.time ?? "灵活"}</strong>
        {task.time && task.endTime ? <span>至 {task.endTime}</span> : null}
      </div>
      <button type="button" className="upcoming-card-body" onClick={onOpen}>
        <span className="upcoming-card-title">{task.title}</span>
        <span className="upcoming-card-meta">
          <i
            className="list-dot"
            style={{ backgroundColor: list?.color ?? "var(--muted)" }}
            aria-hidden="true"
          />
          {list?.name ?? "未分类"}
          {task.priority === "high" ? (
            <em>
              <Flag size={11} aria-hidden="true" />
              重要
            </em>
          ) : null}
          <span>
            <NotebookPen size={12} aria-hidden="true" />
            记录
          </span>
        </span>
        {task.note ? <span className="upcoming-note">{task.note}</span> : null}
      </button>
      <div className="upcoming-actions">
        <button
          type="button"
          onClick={onToggle}
          disabled={pending}
          aria-label={`提前完成「${task.title}」`}
          title="标记完成"
        >
          <Check size={15} strokeWidth={2.4} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onEdit}
          aria-label={`编辑任务「${task.title}」`}
          title="编辑"
        >
          <Pencil size={15} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          aria-label={`删除任务「${task.title}」`}
          title="删除"
        >
          <Trash2 size={15} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export function UpcomingWorkspace({
  tasks,
  lists,
  pending,
  emptyTitle,
  emptyBody,
  onOpenTask,
  onToggleTask,
  onEditTask,
  onDeleteTask,
}: UpcomingWorkspaceProps) {
  const tomorrow = tasks.filter((task) => task.when === "tomorrow");
  const later = tasks.filter((task) => task.when === "later");
  const important = tasks.filter((task) => task.priority === "high").length;
  const groups = [
    {
      id: "tomorrow",
      label: "明天",
      date: relativeDay(1),
      note: "已经放进日程的事",
      tasks: tomorrow,
    },
    {
      id: "later",
      label: "接下来",
      date: "尚未指定日期",
      note: "知道要做，但还不必卡死时间",
      tasks: later,
    },
  ].filter((group) => group.tasks.length > 0);

  return (
    <>
      <div className="view-main upcoming-main">
        <section className="upcoming-hero">
          <div className="upcoming-hero-copy">
            <span className="eyebrow">向前看 · Future lane</span>
            <h2>
              先看见下一步，
              <br />
              <em>不必现在就出发。</em>
            </h2>
            <p>把还没发生的事放远一点，今天才不会被它们挤满。</p>
          </div>
          <div className="horizon">
            <div className="horizon-line" aria-hidden="true" />
            <div className="horizon-stop tomorrow">
              <span>明天</span>
              <strong>{tomorrow.length}</strong>
              <small>{relativeDay(1, false)}</small>
            </div>
            <div className="horizon-stop later">
              <span>接下来</span>
              <strong>{later.length}</strong>
              <small>留有余地</small>
            </div>
          </div>
        </section>

        <section className="upcoming-board" aria-labelledby="upcoming-board-title">
          <header className="upcoming-board-head">
            <div>
              <span className="eyebrow">未来路线</span>
              <h2 id="upcoming-board-title">提前准备，不提前焦虑</h2>
            </div>
            <span>{tasks.length} 项在路上</span>
          </header>

          {groups.length > 0 ? (
            <div className="agenda">
              {groups.map((group) => (
                <section className="agenda-group" key={group.id}>
                  <div className="agenda-date">
                    <span className="agenda-node" aria-hidden="true" />
                    <strong>{group.label}</strong>
                    <small>{group.date}</small>
                    <p>{group.note}</p>
                  </div>
                  <div className="agenda-cards">
                    {group.tasks.map((task) => (
                      <UpcomingCard
                        key={task.id}
                        task={task}
                        list={lists.find((list) => list.id === task.listId)}
                        pending={pending.has(`task:${task.id}`)}
                        onOpen={() => onOpenTask(task.id)}
                        onToggle={() => onToggleTask(task)}
                        onEdit={() => onEditTask(task)}
                        onDelete={() => onDeleteTask(task)}
                      />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="view-empty">
              <span className="view-empty-icon" aria-hidden="true">
                <CalendarRange size={25} />
              </span>
              <h3>{emptyTitle}</h3>
              <p>{emptyBody}</p>
            </div>
          )}
        </section>
      </div>

      <aside className="view-rail upcoming-rail" aria-label="未来计划概览">
        <section className="upcoming-pulse">
          <span className="eyebrow">计划体感</span>
          <h3>未来不是清单，<br />是一条有呼吸的路。</h3>
          <div className="upcoming-stat-grid">
            <div>
              <strong>{tomorrow.length}</strong>
              <span>明天安排</span>
            </div>
            <div>
              <strong>{later.length}</strong>
              <span>稍后再说</span>
            </div>
            <div>
              <strong>{important}</strong>
              <span>需要重视</span>
            </div>
          </div>
        </section>
        <section className="upcoming-next">
          <div className="rail-heading">
            <div>
              <span className="eyebrow">最近落点</span>
              <h2>先为明天留一眼</h2>
            </div>
          </div>
          {tomorrow[0] ? (
            <button type="button" onClick={() => onOpenTask(tomorrow[0].id)}>
              <span className="upcoming-next-time">
                {tomorrow[0].time ?? "明天"}
              </span>
              <strong>{tomorrow[0].title}</strong>
              <span>
                {lists.find((list) => list.id === tomorrow[0].listId)?.name}
              </span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <div className="upcoming-next-empty">
              <Plus size={17} aria-hidden="true" />
              明天暂时留白
            </div>
          )}
        </section>
        <section className="upcoming-rule">
          <span>01</span>
          <p>只有时间与精力都确定的事，才值得被放进“明天”。</p>
        </section>
      </aside>
    </>
  );
}
