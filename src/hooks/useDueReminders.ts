import { listen } from "@tauri-apps/api/event";
import { ask } from "@tauri-apps/plugin-dialog";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Task, TaskPrompt } from "../domain/todo";

interface ReminderOptions {
  tasks: Task[];
  ready: boolean;
  onStart: (taskId: string) => void;
  onOpenFromTray: (taskId: string) => void;
}

function localMinute() {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
}

function localDate() {
  const now = new Date();
  return `${now.getFullYear()}-${now.getMonth() + 1}-${now.getDate()}`;
}

export function useDueReminders({
  tasks,
  ready,
  onStart,
  onOpenFromTray,
}: ReminderOptions) {
  const [prompt, setPrompt] = useState<TaskPrompt | null>(null);
  const seen = useRef(new Set<string>());
  const onStartRef = useRef(onStart);
  const onOpenRef = useRef(onOpenFromTray);
  onStartRef.current = onStart;
  onOpenRef.current = onOpenFromTray;
  const isTauri =
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;

  useEffect(() => {
    if (isTauri || !ready) return;
    const check = () => {
      const minute = localMinute();
      const date = localDate();
      const due = tasks.find((task) => {
        const key = `${task.id}:${date}:${minute}`;
        return (
          task.when === "today" &&
          !task.completed &&
          task.time === minute &&
          !seen.current.has(key)
        );
      });
      if (!due?.time) return;
      seen.current.add(`${due.id}:${date}:${minute}`);
      setPrompt({
        taskId: due.id,
        title: due.title,
        startTime: due.time,
        endTime: due.endTime,
      });
    };
    check();
    const timer = window.setInterval(check, 5000);
    return () => window.clearInterval(timer);
  }, [isTauri, ready, tasks]);

  useEffect(() => {
    if (!isTauri) return;
    let disposed = false;
    const unlisten: Array<() => void> = [];
    void listen<TaskPrompt>("task:due", (event) => {
      if (disposed) return;
      const item = event.payload;
      const askNow = async () => {
        if (disposed) return;
        const range = item.endTime
          ? `${item.startTime}–${item.endTime}`
          : item.startTime;
        const startNow = await ask(
          `「${item.title}」的时间段 ${range} 开始了。\n\n现在开始处理吗？`,
          {
            title: "Day by Day · 时间提醒",
            kind: "info",
            okLabel: "开始处理",
            cancelLabel: "10 分钟后提醒",
          },
        );
        if (disposed) return;
        if (startNow) onStartRef.current(item.taskId);
        else window.setTimeout(() => void askNow(), 10 * 60 * 1000);
      };
      void askNow();
    }).then((stop) => {
      if (disposed) stop();
      else unlisten.push(stop);
    });
    void listen<string>("tray:open-task", (event) => {
      if (!disposed) onOpenRef.current(event.payload);
    }).then((stop) => {
      if (disposed) stop();
      else unlisten.push(stop);
    });
    return () => {
      disposed = true;
      unlisten.forEach((stop) => stop());
    };
  }, [isTauri]);

  const respond = useCallback(
    (action: "start" | "snooze" | "skip") => {
      if (!prompt) return;
      const current = prompt;
      setPrompt(null);
      if (action === "start") onStartRef.current(current.taskId);
      if (action === "snooze") {
        window.setTimeout(() => setPrompt(current), 10 * 60 * 1000);
      }
    },
    [prompt],
  );

  return { prompt, respond };
}
