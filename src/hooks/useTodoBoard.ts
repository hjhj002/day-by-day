import { useCallback, useEffect, useState } from "react";
import {
  EMPTY_BOARD,
  type BoardState,
  type CreateListInput,
  type CreateTaskInput,
  type UpdateTaskInput,
} from "../domain/todo";
import { todoApi } from "../services/todoApi";

export type BoardStatus = "loading" | "ready" | "error";

function errorMessage(error: unknown) {
  if (error instanceof Error) return error.message;
  return "操作没有保存，请稍后再试";
}

export function useTodoBoard() {
  const [board, setBoard] = useState<BoardState>(EMPTY_BOARD);
  const [status, setStatus] = useState<BoardStatus>("loading");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<Set<string>>(() => new Set());

  const refresh = useCallback(async () => {
    setStatus("loading");
    setError(null);
    try {
      const next = await todoApi.getBoard();
      setBoard(next);
      setStatus("ready");
    } catch (caught) {
      setError(errorMessage(caught));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const runMutation = useCallback(
    async (
      key: string,
      operation: () => Promise<BoardState>,
    ): Promise<BoardState> => {
      setPending((current) => new Set(current).add(key));
      setError(null);
      try {
        const next = await operation();
        setBoard(next);
        setStatus("ready");
        return next;
      } catch (caught) {
        const message = errorMessage(caught);
        setError(message);
        throw new Error(message);
      } finally {
        setPending((current) => {
          const next = new Set(current);
          next.delete(key);
          return next;
        });
      }
    },
    [],
  );

  const createTask = useCallback(
    (input: CreateTaskInput) =>
      runMutation("create-task", () => todoApi.createTask(input)),
    [runMutation],
  );

  const updateTask = useCallback(
    (input: UpdateTaskInput) =>
      runMutation(`update-task:${input.taskId}`, () =>
        todoApi.updateTask(input),
      ),
    [runMutation],
  );

  const createList = useCallback(
    (input: CreateListInput) =>
      runMutation("create-list", () => todoApi.createList(input)),
    [runMutation],
  );

  const setTaskCompleted = useCallback(
    (taskId: string, completed: boolean) =>
      runMutation(`task:${taskId}`, () =>
        todoApi.setTaskCompleted(taskId, completed),
      ),
    [runMutation],
  );

  const setStepCompleted = useCallback(
    (stepId: string, done: boolean) =>
      runMutation(`step:${stepId}`, () =>
        todoApi.setStepCompleted(stepId, done),
      ),
    [runMutation],
  );

  const deleteTask = useCallback(
    (taskId: string) =>
      runMutation(`delete-task:${taskId}`, () =>
        todoApi.deleteTask(taskId),
      ),
    [runMutation],
  );

  const deleteList = useCallback(
    (listId: string) =>
      runMutation(`delete-list:${listId}`, () =>
        todoApi.deleteList(listId),
      ),
    [runMutation],
  );

  const updateList = useCallback(
    (listId: string, name: string, color: string) =>
      runMutation(`update-list:${listId}`, () =>
        todoApi.updateList(listId, name, color),
      ),
    [runMutation],
  );

  return {
    board,
    status,
    error,
    pending,
    refresh,
    createTask,
    updateTask,
    createList,
    setTaskCompleted,
    setStepCompleted,
    deleteTask,
    deleteList,
    updateList,
  };
}
