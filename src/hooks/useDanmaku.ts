import { useCallback, useEffect, useRef, useState } from "react";
import {
  DANMAKU_MAX_INTERVAL,
  DANMAKU_MIN_INTERVAL,
  DANMAKU_PACES,
  DANMAKU_STORAGE_KEY,
  DANMAKU_STYLES,
  DEFAULT_DANMAKU_SETTINGS,
  type DanmakuMessage,
  type DanmakuPace,
  type DanmakuSettings,
  type DanmakuStyle,
} from "../domain/danmaku";
import type { Task } from "../domain/todo";

const PACE_RANGE: Record<DanmakuPace, [number, number]> = {
  calm: [45000, 90000],
  normal: [20000, 42000],
  lively: [9000, 20000],
  custom: [1, 1],
};

const LANE_TOPS = [8, 16, 24, 32, 40, 48];
const FIRST_DELAY = 6000;
const PREVIEW_FALLBACK = "「把眼前这一小步走稳」还没完成哦";

function isStyle(value: unknown): value is DanmakuStyle {
  return DANMAKU_STYLES.some((style) => style.id === value);
}

function isPace(value: unknown): value is DanmakuPace {
  return DANMAKU_PACES.some((pace) => pace.id === value);
}

function readSettings(): DanmakuSettings {
  try {
    const raw = window.localStorage.getItem(DANMAKU_STORAGE_KEY);
    if (!raw) return DEFAULT_DANMAKU_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<DanmakuSettings>;
    return {
      enabled:
        typeof parsed.enabled === "boolean"
          ? parsed.enabled
          : DEFAULT_DANMAKU_SETTINGS.enabled,
      style: isStyle(parsed.style)
        ? parsed.style
        : DEFAULT_DANMAKU_SETTINGS.style,
      pace: isPace(parsed.pace) ? parsed.pace : DEFAULT_DANMAKU_SETTINGS.pace,
      intervalSeconds: clampInterval(parsed.intervalSeconds),
    };
  } catch {
    return DEFAULT_DANMAKU_SETTINGS;
  }
}

function clampInterval(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return DEFAULT_DANMAKU_SETTINGS.intervalSeconds;
  }
  return Math.min(DANMAKU_MAX_INTERVAL, Math.max(DANMAKU_MIN_INTERVAL, Math.round(value)));
}

function writeSettings(settings: DanmakuSettings) {
  try {
    window.localStorage.setItem(DANMAKU_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Keep the preference in memory when browser storage is unavailable.
  }
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)];
}

function messageLines(task: Task): string[] {
  const lines: string[] = [];
  const pendingSteps = task.steps.filter((step) => !step.done).length;
  if (task.when === "today" && task.time) {
    const range = task.endTime ? `${task.time}–${task.endTime}` : task.time;
    lines.push(`「${task.title}」安排在 ${range}，记得完成哦`);
  }
  if (pendingSteps > 0) {
    lines.push(`「${task.title}」还有 ${pendingSteps} 步，慢慢来`);
  }
  lines.push(`「${task.title}」还在等你完成`);
  lines.push(`别忘了「${task.title}」哦～`);
  lines.push(`今天也要记得完成「${task.title}」`);
  return lines;
}

interface UseDanmakuOptions {
  tasks: Task[];
  ready: boolean;
  /** Set to false when another window (the fullscreen overlay) schedules messages. */
  autoSchedule?: boolean;
}

interface SpawnOptions {
  style?: DanmakuStyle;
  sampleText?: string;
}

export function useDanmaku({
  tasks,
  ready,
  autoSchedule = true,
}: UseDanmakuOptions) {
  const [settings, setSettings] = useState<DanmakuSettings>(readSettings);
  const [messages, setMessages] = useState<DanmakuMessage[]>([]);
  const tasksRef = useRef(tasks);
  const settingsRef = useRef(settings);
  tasksRef.current = tasks;
  settingsRef.current = settings;

  const sequence = useRef(0);
  const laneFreeAt = useRef<number[]>(LANE_TOPS.map(() => 0));
  const lastTaskId = useRef<string | null>(null);
  const cleanupTimers = useRef<Set<number>>(new Set());

  useEffect(() => {
    const timers = cleanupTimers.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  const removeMessage = useCallback((id: number) => {
    setMessages((current) => current.filter((message) => message.id !== id));
  }, []);

  const spawn = useCallback(
    (options?: SpawnOptions): boolean => {
      const openTasks = tasksRef.current.filter(
        (task) => !task.completed && task.when !== "past",
      );
      let text: string;
      if (openTasks.length === 0) {
        if (!options?.sampleText) return false;
        text = options.sampleText;
      } else {
        const todayTasks = openTasks.filter((task) => task.when === "today");
        const pool = todayTasks.length > 0 ? todayTasks : openTasks;
        const candidates =
          pool.length > 1
            ? pool.filter((task) => task.id !== lastTaskId.current)
            : pool;
        const task = pickRandom(candidates.length > 0 ? candidates : pool);
        lastTaskId.current = task.id;
        text = pickRandom(messageLines(task));
      }

      const now = performance.now();
      const freeLanes = LANE_TOPS.map((_, index) => index).filter(
        (index) => laneFreeAt.current[index] <= now,
      );
      const lane =
        freeLanes.length > 0
          ? pickRandom(freeLanes)
          : Math.floor(Math.random() * LANE_TOPS.length);
      const duration = 13 + Math.random() * 6;
      const top = Math.max(
        4,
        Math.min(LANE_TOPS[lane] + (Math.random() * 3 - 0.5), 58),
      );
      laneFreeAt.current[lane] = now + duration * 1000 + 300;

      const message: DanmakuMessage = {
        id: ++sequence.current,
        text,
        style: options?.style ?? settingsRef.current.style,
        top,
        duration,
        scale: 0.92 + Math.random() * 0.22,
      };
      setMessages((current) => [...current, message]);

      const timer = window.setTimeout(() => {
        cleanupTimers.current.delete(timer);
        removeMessage(message.id);
      }, duration * 1000 + 400);
      cleanupTimers.current.add(timer);
      return true;
    },
    [removeMessage],
  );

  useEffect(() => {
    if (!autoSchedule || !ready || !settings.enabled) return;
    let cancelled = false;
    const pending = new Set<number>();
    const wait = (ms: number, run: () => void) => {
      const timer = window.setTimeout(() => {
        pending.delete(timer);
        if (!cancelled) run();
      }, ms);
      pending.add(timer);
    };
    const schedule = (delay: number) => {
      wait(delay, () => {
        const pace = settingsRef.current.pace;
        const [min, max] = PACE_RANGE[pace];
        const nextDelay =
          pace === "custom"
            ? settingsRef.current.intervalSeconds *
              1000 *
              (0.85 + Math.random() * 0.3)
            : min + Math.random() * (max - min);
        if (spawn() && Math.random() < 0.32) {
          wait(1300 + Math.random() * 900, () => {
            spawn();
          });
        }
        schedule(nextDelay);
      });
    };
    schedule(FIRST_DELAY);
    return () => {
      cancelled = true;
      pending.forEach((timer) => window.clearTimeout(timer));
      pending.clear();
    };
  }, [autoSchedule, ready, settings.enabled, settings.intervalSeconds, settings.pace, spawn]);

  const updateSettings = useCallback((next: DanmakuSettings) => {
    setSettings(next);
    writeSettings(next);
    if (!next.enabled) setMessages([]);
  }, []);

  const preview = useCallback(
    (style?: DanmakuStyle) => {
      spawn({
        style: style ?? settingsRef.current.style,
        sampleText: PREVIEW_FALLBACK,
      });
    },
    [spawn],
  );

  return { settings, updateSettings, messages, removeMessage, preview };
}
