import {
  Check,
  CheckCircle2,
  Clock3,
  Flag,
} from "lucide-react";
import type {
  Task,
  TaskList,
  TaskResourceKind,
  TaskStep,
} from "../domain/todo";
import { TaskResourceButtons } from "./TaskResourceButtons";

interface FocusPanelProps {
  task: Task | null;
  list: TaskList | null;
  pending: Set<string>;
  onToggleStep: (step: TaskStep) => void;
  onCompleteTask: (task: Task) => void;
  onOpenResource: (task: Task, kind: TaskResourceKind) => void;
}

export function FocusPanel({
  task,
  list,
  pending,
  onToggleStep,
  onCompleteTask,
  onOpenResource,
}: FocusPanelProps) {
  if (!task) {
    return (
      <section className="rail-section focus-section" aria-labelledby="focus-heading">
        <div className="focus-empty">
          <span className="empty-icon" aria-hidden="true">
            <CheckCircle2 size={24} strokeWidth={1.6} />
          </span>
          <span className="eyebrow" id="focus-heading">
            此刻专注
          </span>
          <h2>今天没有悬着的事了</h2>
          <p>把时间留给自己，或者再放进一件真正想做的事。</p>
        </div>
      </section>
    );
  }

  const stepsDone = task.steps.filter((step) => step.done).length;
  const allStepsDone =
    task.steps.length > 0 && stepsDone === task.steps.length;
  const whenLabel =
    task.when === "tomorrow"
      ? "明天"
      : task.when === "later"
        ? "以后"
        : task.when === "inbox"
          ? "待安排"
          : "今天";

  return (
    <section
      className={`rail-section focus-section ${task.completed ? "is-complete" : ""}`}
      aria-labelledby="focus-heading"
    >
      <div className="focus-head">
        <div>
          <span className="status-dot" aria-hidden="true" />
          <span id="focus-heading">
            {task.completed ? "已完成的事" : "此刻专注"}
          </span>
        </div>
        <span className="focus-time">
          {task.time
            ? `${task.time}${task.endTime ? `–${task.endTime}` : ""}`
            : whenLabel}
        </span>
      </div>
      <h2>{task.title}</h2>
      <p className="focus-note">
        {task.note ?? "不需要一次做很多，只要把眼前这一小步走稳。"}
      </p>
      <div className="focus-context">
        <span>
          <i
            className="list-dot"
            style={{ backgroundColor: list?.color ?? "var(--muted)" }}
            aria-hidden="true"
          />
          {list?.name ?? "未分类"}
        </span>
        {task.priority === "high" ? (
          <span className="focus-priority">
            <Flag size={12} aria-hidden="true" />
            重要
          </span>
        ) : null}
      </div>
      <TaskResourceButtons
        task={task}
        onOpen={onOpenResource}
        className="focus-resources"
      />

      {task.steps.length > 0 ? (
        <>
          <div className="steps-title">
            <span>完成路径</span>
            <span>
              {stepsDone}/{task.steps.length}
            </span>
          </div>
          <div className="step-list">
            {task.steps.map((step) => (
              <button
                type="button"
                key={step.id}
                className={step.done ? "done" : ""}
                aria-pressed={step.done}
                onClick={() => onToggleStep(step)}
                disabled={pending.has(`step:${step.id}`)}
              >
                <span className="step-check" aria-hidden="true">
                  <Check size={12} strokeWidth={3} />
                </span>
                <span>{step.title}</span>
              </button>
            ))}
          </div>
          <div className="step-progress" aria-hidden="true">
            <i style={{ width: `${(stepsDone / task.steps.length) * 100}%` }} />
          </div>
          <p className="focus-foot">
            {allStepsDone
              ? "这些步骤都完成了，可以把整件事收好。"
              : `再完成 ${task.steps.length - stepsDone} 步，就能把这件事收好。`}
          </p>
        </>
      ) : task.completed ? (
        <div className="focus-done-note">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>这一件已经完成，做得很好。</span>
        </div>
      ) : (
        <div className="focus-quiet-note">
          <Clock3 size={16} aria-hidden="true" />
          <span>为这件事留出一段不被打扰的时间。</span>
        </div>
      )}

      {!task.completed && task.steps.length === 0 ? (
        <button
          type="button"
          className="focus-complete"
          onClick={() => onCompleteTask(task)}
          disabled={pending.has(`task:${task.id}`)}
        >
          <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          完成这件事
        </button>
      ) : null}
      {!task.completed && allStepsDone ? (
        <button
          type="button"
          className="focus-complete"
          onClick={() => onCompleteTask(task)}
          disabled={pending.has(`task:${task.id}`)}
        >
          <Check size={16} strokeWidth={2.4} aria-hidden="true" />
          完成整件事
        </button>
      ) : null}
    </section>
  );
}
