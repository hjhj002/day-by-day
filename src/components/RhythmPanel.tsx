import { ChevronRight, Flag, Leaf } from "lucide-react";
import type { Task } from "../domain/todo";

interface RhythmPanelProps {
  todayTasks: Task[];
  onFocusPriority: (task: Task) => void;
}

export function RhythmPanel({
  todayTasks,
  onFocusPriority,
}: RhythmPanelProps) {
  const groups = [
    {
      label: "上午",
      tasks: todayTasks.filter(
        (task) => Boolean(task.time) && Number(task.time?.slice(0, 2)) < 12,
      ),
    },
    {
      label: "下午",
      tasks: todayTasks.filter((task) => {
        const hour = Number(task.time?.slice(0, 2));
        return Boolean(task.time) && hour >= 12 && hour < 18;
      }),
    },
    {
      label: "晚上",
      tasks: todayTasks.filter(
        (task) => !task.time || Number(task.time.slice(0, 2)) >= 18,
      ),
    },
  ];
  const priorityTask = todayTasks.find(
    (task) => !task.completed && task.priority === "high",
  );
  const highPriorityCount = todayTasks.filter(
    (task) => !task.completed && task.priority === "high",
  ).length;

  return (
    <section
      className="rail-section rhythm-section"
      aria-labelledby="rhythm-title"
    >
      <div className="rail-heading">
        <div>
          <span className="eyebrow">今日提醒</span>
          <h2 id="rhythm-title">今天的节奏</h2>
        </div>
        <span>3 个时段</span>
      </div>
      {priorityTask ? (
        <button
          type="button"
          className="priority-signal"
          onClick={() => onFocusPriority(priorityTask)}
        >
          <span className="signal-icon" aria-hidden="true">
            <Flag size={15} />
          </span>
          <span>
            {highPriorityCount > 1
              ? `还有 ${highPriorityCount} 件重要任务，先挑一件开始。`
              : "先完成那件重要的事。"}
          </span>
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      ) : (
        <div className="priority-signal calm">
          <span className="signal-icon" aria-hidden="true">
            <Leaf size={15} />
          </span>
          <span>重要的事都安顿好了，按自己的节奏来。</span>
        </div>
      )}
      <div className="dayparts">
        {groups.map((group) => {
          const done = group.tasks.filter((task) => task.completed).length;
          const percent =
            group.tasks.length === 0
              ? 0
              : Math.round((done / group.tasks.length) * 100);
          return (
            <div className="daypart" key={group.label}>
              <span>{group.label}</span>
              <div className="daypart-track" aria-hidden="true">
                <i style={{ width: `${percent}%` }} />
              </div>
              <strong>
                {done}
                <small>/{group.tasks.length}</small>
              </strong>
            </div>
          );
        })}
      </div>
    </section>
  );
}
