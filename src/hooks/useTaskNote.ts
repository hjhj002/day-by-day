import { useCallback, useEffect, useRef, useState } from "react";
import { todoApi } from "../services/todoApi";

export type NotePhase =
  | "idle"
  | "loading"
  | "ready"
  | "saving"
  | "saved"
  | "error";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/gif",
  "image/webp",
]);

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

function messageFrom(error: unknown) {
  if (error instanceof Error) return error.message;
  return "记录没有保存，请稍后再试";
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const separator = result.indexOf(",");
      resolve(separator >= 0 ? result.slice(separator + 1) : result);
    };
    reader.onerror = () => reject(new Error("无法读取这张图片"));
    reader.readAsDataURL(file);
  });
}

export function useTaskNote(taskId: string | null) {
  const [content, setContentState] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [filePath, setFilePath] = useState("");
  const [exists, setExists] = useState(false);
  const [phase, setPhase] = useState<NotePhase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const activeTaskRef = useRef<string | null>(taskId);

  useEffect(() => {
    activeTaskRef.current = taskId;
    setContentState("");
    setSavedContent("");
    setFilePath("");
    setExists(false);
    setError(null);
    if (!taskId) {
      setPhase("idle");
      return;
    }

    let cancelled = false;
    setPhase("loading");
    void todoApi
      .getTaskNote(taskId)
      .then((note) => {
        if (cancelled || activeTaskRef.current !== taskId) return;
        setContentState(note.content);
        setSavedContent(note.content);
        setFilePath(note.filePath);
        setExists(note.exists);
        setPhase(note.exists ? "saved" : "ready");
      })
      .catch((caught: unknown) => {
        if (cancelled || activeTaskRef.current !== taskId) return;
        setError(messageFrom(caught));
        setPhase("error");
      });

    return () => {
      cancelled = true;
    };
  }, [taskId, reloadToken]);

  const persist = useCallback(
    async (taskToSave: string, value: string) => {
      setPhase("saving");
      setError(null);
      try {
        const note = await todoApi.saveTaskNote(taskToSave, value);
        if (activeTaskRef.current !== taskToSave) return true;
        setSavedContent(note.content);
        setFilePath(note.filePath);
        setExists(note.exists);
        setPhase("saved");
        return true;
      } catch (caught) {
        if (activeTaskRef.current !== taskToSave) return false;
        setError(messageFrom(caught));
        setPhase("error");
        return false;
      }
    },
    [],
  );

  const dirty = phase !== "loading" && phase !== "idle" && content !== savedContent;

  useEffect(() => {
    if (
      !taskId ||
      !dirty ||
      phase === "saving" ||
      phase === "error"
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      void persist(taskId, content);
    }, 900);
    return () => window.clearTimeout(timer);
  }, [content, dirty, persist, phase, taskId]);

  const updateContent = useCallback((value: string) => {
    setContentState(value);
    setError(null);
    setPhase((current) =>
      current === "loading" || current === "saving" ? current : "ready",
    );
  }, []);

  const saveCurrent = useCallback(async () => {
    if (!taskId || phase === "loading") return false;
    return persist(taskId, content);
  }, [content, persist, phase, taskId]);

  const reload = useCallback(() => {
    setReloadToken((value) => value + 1);
  }, []);

  /**
   * 把一张图片保存到任务记录目录的 images 文件夹，
   * 返回要插入 Markdown 的引用片段；失败时返回 null 并给出提示。
   */
  const attachImage = useCallback(async (file: File): Promise<string | null> => {
    const taskToSave = activeTaskRef.current;
    if (!taskToSave) {
      setImageError("还没有打开任务记录");
      return null;
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      setImageError("只支持 PNG、JPEG、GIF 或 WebP 图片");
      return null;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setImageError("图片不能超过 15 MB");
      return null;
    }
    try {
      const dataBase64 = await readFileAsBase64(file);
      const { name } = await todoApi.saveTaskImage(
        taskToSave,
        dataBase64,
        file.type,
      );
      setImageError(null);
      return `![image](images/${name})`;
    } catch (caught) {
      setImageError(`图片没有保存：${messageFrom(caught)}`);
      return null;
    }
  }, []);

  const clearImageError = useCallback(() => setImageError(null), []);

  return {
    content,
    savedContent,
    filePath,
    exists,
    phase,
    error,
    imageError,
    dirty,
    updateContent,
    saveCurrent,
    reload,
    attachImage,
    clearImageError,
  };
}
