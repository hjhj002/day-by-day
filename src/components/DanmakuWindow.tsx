import { listen } from "@tauri-apps/api/event";
import { useEffect, useState } from "react";
import type { DanmakuSettings, DanmakuStyle } from "../domain/danmaku";
import type { Task } from "../domain/todo";
import { useDanmaku } from "../hooks/useDanmaku";
import { todoApi } from "../services/todoApi";
import { DanmakuOverlay } from "./DanmakuOverlay";

const REFRESH_INTERVAL = 15000;

/**
 * Rendered inside the transparent, always-on-top "danmaku" window.
 * The task board is polled so the overlay stays useful even when the main
 * window is hidden; the main window also pushes immediate refreshes.
 */
export function DanmakuWindow() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [ready, setReady] = useState(false);
  const { updateSettings, messages, removeMessage, preview } = useDanmaku({
    tasks,
    ready,
  });

  useEffect(() => {
    let disposed = false;
    const refresh = () => {
      void todoApi
        .getBoard()
        .then((board) => {
          if (disposed) return;
          setTasks(board.tasks);
          setReady(true);
        })
        .catch(() => {
          // The backend may still be connecting; the next poll retries.
        });
    };
    refresh();
    const poll = window.setInterval(refresh, REFRESH_INTERVAL);

    const unlisteners: Array<Promise<() => void>> = [
      listen<DanmakuSettings>("danmaku:settings", (event) => {
        updateSettings(event.payload);
      }),
      listen<{ style?: DanmakuStyle }>("danmaku:preview", (event) => {
        preview(event.payload?.style);
      }),
      listen("danmaku:refresh", refresh),
    ];
    return () => {
      disposed = true;
      window.clearInterval(poll);
      unlisteners.forEach((pending) => {
        void pending
          .then((stop) => stop())
          .catch(() => undefined);
      });
    };
  }, [preview, updateSettings]);

  return <DanmakuOverlay messages={messages} onDone={removeMessage} />;
}
