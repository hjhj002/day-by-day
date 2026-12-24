import type { Task, TaskList } from "../domain/todo";

interface DayBriefProps {
  todayTasks: Task[];
  completedToday: number;
  nextTask: Task | null;
  lists: TaskList[];
}

export function DayBrief({
  todayTasks,
  completedToday,
  nextTask,
  lists,
}: DayBriefProps) {
  const openToday = todayTasks.length - completedToday;
  const percent =
    todayTasks.length === 0
      ? 0
      : Math.round((completedToday / todayTasks.length) * 100);
  const headline =
    todayTasks.length === 0
      ? "今天还没有安排"
      : completedToday === todayTasks.length
        ? "今天的事，都收好了"
        : completedToday === 0
          ? "从最小的一件开始"
          : percent >= 70
            ? "最后几件，慢慢收尾"
            : "节奏正好，继续向前";
  const line =
    todayTasks.length === 0
      ? "给今天放一件真正想做的事吧。"
      : completedToday === todayTasks.length
        ? "每一个勾选都算数，剩下的时间留给自己。"
        : `已经完成 ${completedToday} 项，还有 ${openToday} 件小事在等你。`;
  const circumference = 2 * Math.PI * 31;

  return (
    <section className="day-brief" aria-labelledby="brief-title">
      <div
        className="progress-ring"
        role="img"
        aria-label={`今日已完成 ${percent}%`}
      >
        <svg viewBox="0 0 76 76" aria-hidden="true">
          <defs>
            <linearGradient
              id="ring-gradient"
              x1="8"
              y1="8"
              x2="68"
              y2="68"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#73e6ad" />
              <stop offset="1" stopColor="#c1f07a" />
            </linearGradient>
          </defs>
          <circle className="ring-track" cx="38" cy="38" r="31" />
          <circle
            className="ring-value"
            cx="38"
            cy="38"
            r="31"
            strokeDasharray={circumference}
            strokeDashoffset={circumference * (1 - percent / 100)}
          />
        </svg>
        <span>
          {percent}
          <small>%</small>
        </span>
      </div>
      <div className="brief-copy">
        <span className="eyebrow">今日节奏</span>
        <h2 id="brief-title">{headline}</h2>
        <p>{line}</p>
        <div className="brief-segments" aria-hidden="true">
          {todayTasks.map((task, index) => (
            <i
              key={task.id}
              className={index < completedToday ? "done" : ""}
            />
          ))}
        </div>
      </div>
      <div className="brief-next">
        <span className="eyebrow">接下来</span>
        {nextTask ? (
          <>
            <strong>{nextTask.time ?? "稍后"}</strong>
            <span>
              {lists.find((list) => list.id === nextTask.listId)?.name ??
                "未分类"}
            </span>
          </>
        ) : (
          <>
            <strong>留白</strong>
            <span>给今天一点余地</span>
          </>
        )}
      </div>
    </section>
  );
}
