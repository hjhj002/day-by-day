import type {
  Task,
  TaskList,
  TaskResourceKind,
  TaskStep,
} from "../domain/todo";
import { FocusPanel } from "./FocusPanel";
import { RhythmPanel } from "./RhythmPanel";
import { WeekPanel } from "./WeekPanel";

interface RightRailProps {
  selectedTask: Task | null;
  selectedList: TaskList | null;
  todayTasks: Task[];
  completedToday: number;
  pending: Set<string>;
  onToggleStep: (step: TaskStep) => void;
  onCompleteTask: (task: Task) => void;
  onOpenResource: (task: Task, kind: TaskResourceKind) => void;
  onFocusPriority: (task: Task) => void;
}

export function RightRail({
  selectedTask,
  selectedList,
  todayTasks,
  completedToday,
  pending,
  onToggleStep,
  onCompleteTask,
  onOpenResource,
  onFocusPriority,
}: RightRailProps) {
  return (
    <aside className="right-rail" aria-label="今日专注与节奏">
      <FocusPanel
        task={selectedTask}
        list={selectedList}
        pending={pending}
        onToggleStep={onToggleStep}
        onCompleteTask={onCompleteTask}
        onOpenResource={onOpenResource}
      />
      <RhythmPanel
        todayTasks={todayTasks}
        onFocusPriority={onFocusPriority}
      />
      <WeekPanel todayTasks={todayTasks} completedToday={completedToday} />
    </aside>
  );
}
