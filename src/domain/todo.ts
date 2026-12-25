export type When = "today" | "tomorrow" | "later" | "inbox" | "past";
export type Priority = "low" | "medium" | "high";
export type StatusFilter = "all" | "open" | "done";
export type NavView = "today" | "upcoming" | "completed" | "inbox";
export type View = NavView | `list:${string}`;

export interface TaskStep {
  id: string;
  title: string;
  done: boolean;
}

export type TaskResourceKind = "folder" | "app" | "website";

export interface TaskResource {
  id: string;
  kind: TaskResourceKind;
  target: string;
}

export interface TaskResourceInput {
  kind: TaskResourceKind;
  target: string;
}

export interface Task {
  id: string;
  title: string;
  note: string | null;
  listId: string;
  when: When;
  completed: boolean;
  priority: Priority;
  time: string | null;
  endTime: string | null;
  resources: TaskResource[];
  steps: TaskStep[];
}

export interface ApplicationInfo {
  name: string;
  path: string;
}

export interface TaskList {
  id: string;
  name: string;
  color: string;
}

export interface BoardState {
  tasks: Task[];
  lists: TaskList[];
}

export interface CreateTaskInput {
  title: string;
  listId: string;
  when: When;
  priority: Priority;
  time: string | null;
  endTime: string | null;
  note: string | null;
  resources: TaskResourceInput[];
  createFolder: boolean;
}

export interface CreateListInput {
  name: string;
  color: string;
}

export interface UpdateTaskInput {
  taskId: string;
  title: string;
  listId: string;
  when: When;
  priority: Priority;
  time: string | null;
  endTime: string | null;
  resources: TaskResourceInput[];
  createFolder: boolean;
}

export interface TaskNote {
  taskId: string;
  content: string;
  filePath: string;
  exists: boolean;
}

export interface StorageSettings {
  vaultDir: string;
  usesDefault: boolean;
}

export interface StorageUpdateInput {
  vaultDir: string;
  migrateExisting: boolean;
}

export interface StorageUpdateResult {
  vaultDir: string;
  movedFiles: number;
}

export interface TaskPrompt {
  taskId: string;
  title: string;
  startTime: string;
  endTime: string | null;
}

export const EMPTY_BOARD: BoardState = {
  tasks: [],
  lists: [],
};

export const TIME_OPTIONS = Array.from({ length: 96 }, (_, index) => {
  const minutes = index * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
});

export const LIST_COLORS = [
  "#78e5ad",
  "#f0c66d",
  "#7fb6e5",
  "#d4a0e8",
  "#ea9b82",
];
