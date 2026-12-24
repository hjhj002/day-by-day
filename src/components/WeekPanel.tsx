import type { Task } from "../domain/todo";

interface WeekPanelProps {
  todayTasks: Task[];
  completedToday: number;
}

export function WeekPanel({ todayTasks, completedToday }: WeekPanelProps) {
  const now = new Date();
  const todayColumn = now.getDay() === 0 ? 6 : now.getDay() - 1;
  const labels = ["一", "二", "三", "四", "五", "六", "日"];
  const pastCounts = [4, 6, 5, 3, 2, 1, 0];
  const counts = labels.map((_, index) => {
    if (index < todayColumn) return pastCounts[index];
    if (index === todayColumn) return completedToday;
    return 0;
  });
  const activeDays = counts.filter((count) => count > 0).length;

  return (
    <section className="rail-section week-section" aria-labelledby="week-title">
      <div className="rail-heading">
        <div>
          <span className="eyebrow">本周</span>
          <h2 id="week-title">这一周的节奏</h2>
        </div>
        <span>{todayTasks.filter((task) => task.completed).length} 项完成</span>
      </div>
      <div className="week-bars" aria-label="本周每日完成任务数">
        {counts.map((count, index) => (
          <div
            key={labels[index]}
            className={index === todayColumn ? "today" : ""}
            title={`周${labels[index]}：${count} 项`}
          >
            <span className="bar-area" aria-hidden="true">
              <i
                style={{
                  height:
                    count === 0
                      ? "4px"
                      : `${Math.max(18, (count / 6) * 100)}%`,
                }}
              />
            </span>
            <small>{labels[index]}</small>
          </div>
        ))}
      </div>
      <p className="week-note">
        本周已有 <strong>{activeDays}</strong>{" "}
        天留下完成记录，微小也算前进。
      </p>
    </section>
  );
}
