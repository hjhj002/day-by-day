import { useEffect, useState } from "react";
import { localDateKey } from "../domain/todo";

/**
 * 返回“今天”的日期键（本地时区），并在跨过午夜时自动更新，
 * 让依赖“今天”的过滤（如今日清单只保留今天完成的任务）不用重启应用也能换天。
 */
export function useTodayKey(): string {
  const [todayKey, setTodayKey] = useState(() => localDateKey(new Date()));

  useEffect(() => {
    const now = new Date();
    const nextMidnight = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
    );
    const delay = Math.max(
      30_000,
      nextMidnight.getTime() - now.getTime() + 1_000,
    );
    const timer = window.setTimeout(() => {
      setTodayKey(localDateKey(new Date()));
    }, delay);
    return () => window.clearTimeout(timer);
  }, [todayKey]);

  return todayKey;
}
