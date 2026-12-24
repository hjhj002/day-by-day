import { useCallback, useEffect, useRef, useState } from "react";
import { todoApi } from "../services/todoApi";

export type NotePhase =
  | "idle"
  | "loading"
  | "ready"
  | "saving"
  | "saved"
  | "error";

function messageFrom(error: unknown) {
  if (error instanceof Error) return error.message;
  return "记录没有保存，请稍后再试";
}

export function useTaskNote(taskId: string | null) {
  const [content, setContentState] = useState("");
  const [savedContent, setSavedContent] = useState("");
  const [filePath, setFilePath] = useState("");
  const [exists, setExists] = useState(false);
  const [phase, setPhase] = useState<NotePhase>("idle");
  const [error, setError] = useState<string | null>(null);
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

  return {
    content,
    savedContent,
    filePath,
    exists,
    phase,
    error,
    dirty,
    updateContent,
    saveCurrent,
    reload,
  };
}
