import { BellRing, Clock3, Play } from "lucide-react";
import type { TaskPrompt } from "../domain/todo";

interface DuePromptDialogProps {
  prompt: TaskPrompt;
  onRespond: (action: "start" | "snooze" | "skip") => void;
}

export function DuePromptDialog({ prompt, onRespond }: DuePromptDialogProps) {
  const range = prompt.endTime
    ? `${prompt.startTime}–${prompt.endTime}`
    : prompt.startTime;
  return (
    <div className="due-backdrop">
      <section
        className="due-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="due-title"
      >
        <span className="due-icon" aria-hidden="true">
          <BellRing size={24} />
        </span>
        <span className="eyebrow">时间到了 · {range}</span>
        <h2 id="due-title">现在开始「{prompt.title}」吗？</h2>
        <p>进入专注后可以继续记录 Markdown，也可以随时回到任务列表。</p>
        <div className="due-actions">
          <button
            type="button"
            className="due-start"
            onClick={() => onRespond("start")}
          >
            <Play size={16} aria-hidden="true" />
            开始处理
          </button>
          <button type="button" onClick={() => onRespond("snooze")}>
            <Clock3 size={15} aria-hidden="true" />
            10 分钟后提醒
          </button>
        </div>
        <button
          type="button"
          className="due-skip"
          onClick={() => onRespond("skip")}
        >
          今天不再提醒
        </button>
      </section>
    </div>
  );
}
