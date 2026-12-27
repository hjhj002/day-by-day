import { invoke } from "@tauri-apps/api/core";
import type {
  ApplicationInfo,
  BoardState,
  CreateListInput,
  CreateTaskInput,
  StorageSettings,
  StorageUpdateInput,
  StorageUpdateResult,
  TaskNote,
  UpdateTaskInput,
} from "../domain/todo";

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ?? "http://127.0.0.1:4317/api";

function isTauriRuntime() {
  return typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
}

function messageFrom(error: unknown) {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "请求失败，请稍后再试";
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
  } catch {
    throw new Error("连不上 Rust 后端，请确认 PostgreSQL 与 API 服务已启动");
  }

  const payload = (await response.json().catch(() => null)) as
    | T
    | { error?: string }
    | null;
  if (!response.ok) {
    const apiError =
      payload && typeof payload === "object" && "error" in payload
        ? payload.error
        : undefined;
    throw new Error(
      apiError || `请求失败（${response.status}）`,
    );
  }
  return payload as T;
}

async function nativeInvoke<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw new Error(messageFrom(error));
  }
}

export const todoApi = {
  getBoard(): Promise<BoardState> {
    if (isTauriRuntime()) return nativeInvoke("get_board");
    return request("/board");
  },

  createTask(input: CreateTaskInput): Promise<BoardState> {
    if (isTauriRuntime()) return nativeInvoke("create_task", { input });
    return request("/tasks", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  createList(input: CreateListInput): Promise<BoardState> {
    if (isTauriRuntime()) return nativeInvoke("create_list", { input });
    return request("/lists", {
      method: "POST",
      body: JSON.stringify(input),
    });
  },

  updateTask(input: UpdateTaskInput): Promise<BoardState> {
    if (isTauriRuntime()) return nativeInvoke("update_task", { input });
    const { taskId, ...body } = input;
    return request(`/tasks/${taskId}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    });
  },

  listApplications(): Promise<ApplicationInfo[]> {
    if (isTauriRuntime()) return nativeInvoke("list_applications");
    return request("/applications");
  },

  openTaskResource(taskId: string, resourceId: string): Promise<void> {
    if (isTauriRuntime()) {
      return nativeInvoke("open_task_resource", {
        input: { taskId, resourceId },
      });
    }
    return request(`/tasks/${taskId}/open`, {
      method: "POST",
      body: JSON.stringify({ resourceId }),
    }).then(() => undefined);
  },

  openNoteWindow(taskId: string): Promise<void> {
    if (isTauriRuntime()) {
      return nativeInvoke("open_note_window", { input: { taskId } });
    }
    window.open(`note.html#${taskId}`, "_blank", "noopener");
    return Promise.resolve();
  },

  closeNoteWindow(): Promise<void> {
    if (isTauriRuntime()) {
      return nativeInvoke("close_note_window");
    }
    window.close();
    return Promise.resolve();
  },

  setTaskCompleted(taskId: string, completed: boolean): Promise<BoardState> {
    if (isTauriRuntime()) {
      return nativeInvoke("set_task_completed", {
        input: { taskId, completed },
      });
    }
    return request(`/tasks/${taskId}/completion`, {
      method: "PATCH",
      body: JSON.stringify({ completed }),
    });
  },

  setStepCompleted(stepId: string, done: boolean): Promise<BoardState> {
    if (isTauriRuntime()) {
      return nativeInvoke("set_step_completed", {
        input: { stepId, done },
      });
    }
    return request(`/steps/${stepId}/completion`, {
      method: "PATCH",
      body: JSON.stringify({ done }),
    });
  },

  getTaskNote(taskId: string): Promise<TaskNote> {
    if (isTauriRuntime()) {
      return nativeInvoke("get_task_note", { input: { taskId } });
    }
    return request(`/tasks/${taskId}/note`);
  },

  saveTaskNote(taskId: string, content: string): Promise<TaskNote> {
    if (isTauriRuntime()) {
      return nativeInvoke("save_task_note", {
        input: { taskId, content },
      });
    }
    return request(`/tasks/${taskId}/note`, {
      method: "PUT",
      body: JSON.stringify({ content }),
    });
  },

  saveTaskImage(
    taskId: string,
    dataBase64: string,
    mime: string,
  ): Promise<{ name: string }> {
    if (isTauriRuntime()) {
      return nativeInvoke("save_task_image", {
        input: { taskId, mime, dataBase64 },
      });
    }
    return request(`/tasks/${taskId}/images`, {
      method: "POST",
      body: JSON.stringify({ mime, dataBase64 }),
    });
  },

  getTaskImage(
    taskId: string,
    name: string,
  ): Promise<{ mime: string; dataBase64: string }> {
    if (isTauriRuntime()) {
      return nativeInvoke("get_task_image", { input: { taskId, name } });
    }
    return request(`/tasks/${taskId}/images/${encodeURIComponent(name)}`);
  },

  getStorageSettings(): Promise<StorageSettings> {
    if (isTauriRuntime()) return nativeInvoke("get_storage_settings");
    return request("/settings/storage");
  },

  updateStorageLocation(
    input: StorageUpdateInput,
  ): Promise<StorageUpdateResult> {
    if (isTauriRuntime()) {
      return nativeInvoke("update_storage_location", { input });
    }
    return request("/settings/storage", {
      method: "PUT",
      body: JSON.stringify(input),
    });
  },

  deleteTask(taskId: string): Promise<BoardState> {
    if (isTauriRuntime()) {
      return nativeInvoke("delete_task", { input: { taskId } });
    }
    return request(`/tasks/${taskId}`, { method: "DELETE" });
  },

  deleteList(listId: string): Promise<BoardState> {
    if (isTauriRuntime()) {
      return nativeInvoke("delete_list", { input: { listId } });
    }
    return request(`/lists/${listId}`, { method: "DELETE" });
  },

  updateList(listId: string, name: string, color: string): Promise<BoardState> {
    if (isTauriRuntime()) {
      return nativeInvoke("update_list", {
        input: { listId, name, color },
      });
    }
    return request(`/lists/${listId}`, {
      method: "PATCH",
      body: JSON.stringify({ name, color }),
    });
  },
};
