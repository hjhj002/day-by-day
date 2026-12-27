import { emitTo } from "@tauri-apps/api/event";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { DanmakuOverlay } from "../components/DanmakuOverlay";
import { DanmakuSettingsDialog } from "../components/DanmakuSettingsDialog";
import { DayBrief } from "../components/DayBrief";
import { DeleteConfirmDialog } from "../components/DeleteConfirmDialog";
import { DuePromptDialog } from "../components/DuePromptDialog";
import { EditListDialog } from "../components/EditListDialog";
import { EditTaskDialog } from "../components/EditTaskDialog";
import { CompletedWorkspace } from "../components/CompletedWorkspace";
import { ConnectionGate, Toast, type ToastState } from "../components/Feedback";
import { InboxWorkspace } from "../components/InboxWorkspace";
import { MobileLists, MobileNav } from "../components/Navigation";
import { NoteDrawer } from "../components/NoteDrawer";
import { RightRail } from "../components/RightRail";
import { Sidebar } from "../components/Sidebar";
import { TaskPanel } from "../components/TaskPanel";
import { Topbar } from "../components/Topbar";
import { UpcomingWorkspace } from "../components/UpcomingWorkspace";
import type {
  CreateListInput,
  Priority,
  StatusFilter,
  Task,
  TaskList,
  TaskResource,
  TaskResourceInput,
  TaskStep,
  UpdateTaskInput,
  View,
  When,
} from "../domain/todo";
import { completedOnDay } from "../domain/todo";
import { useDanmaku } from "../hooks/useDanmaku";
import { useTodoBoard } from "../hooks/useTodoBoard";
import { useDueReminders } from "../hooks/useDueReminders";
import { useTodayKey } from "../hooks/useTodayKey";
import { todoApi } from "../services/todoApi";

export function TodoWorkspacePage() {
  const {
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
  } = useTodoBoard();
  const [view, setView] = useState<View>("today");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [activeTaskId, setActiveTaskId] = useState<string | null>(null);
  const [noteTaskId, setNoteTaskId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composerTitle, setComposerTitle] = useState("");
  const [composerListId, setComposerListId] = useState("");
  const [composerTime, setComposerTime] = useState("");
  const [composerEndTime, setComposerEndTime] = useState("");
  const [composerPriority, setComposerPriority] =
    useState<Priority>("medium");
  const [composerResources, setComposerResources] = useState<
    TaskResourceInput[]
  >([]);
  const [composerCreateFolder, setComposerCreateFolder] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<
    { kind: "task"; task: Task } | { kind: "list"; list: TaskList } | null
  >(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [editList, setEditList] = useState<TaskList | null>(null);
  const [editTaskId, setEditTaskId] = useState<string | null>(null);
  const [danmakuOpen, setDanmakuOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const composerInputRef = useRef<HTMLInputElement>(null);
  const todayKey = useTodayKey();

  const { tasks, lists } = board;
  const editTask = editTaskId
    ? tasks.find((task) => task.id === editTaskId) ?? null
    : null;
  const isTauri =
    typeof window !== "undefined" && "__TAURI_INTERNALS__" in window;
  // In the desktop app, the fullscreen overlay window schedules danmaku itself;
  // the browser preview keeps rendering them inside this window.
  const danmaku = useDanmaku({
    tasks,
    ready: status === "ready" && !isTauri,
    autoSchedule: !isTauri,
  });

  useEffect(() => {
    if (!isTauri) return;
    void emitTo("danmaku", "danmaku:settings", danmaku.settings).catch(
      () => undefined,
    );
  }, [isTauri, danmaku.settings]);

  useEffect(() => {
    if (!isTauri) return;
    void emitTo("danmaku", "danmaku:refresh").catch(() => undefined);
  }, [isTauri, tasks]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (composerOpen) {
      requestAnimationFrame(() => composerInputRef.current?.focus());
    }
  }, [composerOpen]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const typing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        target?.isContentEditable;
      const commandK =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      if (commandK || (!typing && event.key === "/")) {
        event.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleShortcut);
    return () => window.removeEventListener("keydown", handleShortcut);
  }, []);

  // 今日清单 = 今天的任务中未完成的 + 今天刚完成的；
  // 过去（昨天及更早）完成的任务不在这里显示，只留在“完成记录”里。
  const todayTasks = useMemo(
    () =>
      tasks.filter(
        (task) =>
          task.when === "today" &&
          (!task.completed || completedOnDay(task, todayKey)),
      ),
    [tasks, todayKey],
  );
  const completedToday = todayTasks.filter((task) => task.completed).length;
  const openCandidates = useMemo(
    () =>
      tasks
        .filter((task) => !task.completed)
        .sort(
          (a, b) =>
            Number(a.when !== "today") - Number(b.when !== "today"),
        ),
    [tasks],
  );
  const selectedTask =
    tasks.find((task) => task.id === activeTaskId) ??
    openCandidates[0] ??
    null;
  const nextTask =
    selectedTask && !selectedTask.completed
      ? selectedTask
      : openCandidates[0] ?? null;
  const selectedList = selectedTask
    ? lists.find((list) => list.id === selectedTask.listId) ?? null
    : null;
  const noteTask = noteTaskId
    ? tasks.find((task) => task.id === noteTaskId) ?? null
    : null;
  const noteTaskList = noteTask
    ? lists.find((list) => list.id === noteTask.listId) ?? null
    : null;

  const baseViewTasks = useMemo(() => {
    if (view === "today") {
      return todayTasks;
    }
    if (view === "upcoming") {
      return tasks.filter(
        (task) =>
          (task.when === "tomorrow" || task.when === "later") && !task.completed,
      );
    }
    if (view === "completed") {
      return tasks.filter((task) => task.completed);
    }
    if (view === "inbox") {
      return tasks.filter((task) => task.when === "inbox" && !task.completed);
    }
    const listId = view.slice(5);
    return tasks.filter((task) => task.listId === listId);
  }, [tasks, view, todayTasks]);

  const searchedTasks = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("zh-CN");
    if (!normalized) return baseViewTasks;
    return baseViewTasks.filter((task) => {
      const list = lists.find((item) => item.id === task.listId);
      return `${task.title} ${task.note ?? ""} ${list?.name ?? ""}`
        .toLocaleLowerCase("zh-CN")
        .includes(normalized);
    });
  }, [baseViewTasks, lists, query]);

  const filterCounts = {
    all: searchedTasks.length,
    open: searchedTasks.filter((task) => !task.completed).length,
    done: searchedTasks.filter((task) => task.completed).length,
  };
  const visibleTasks = useMemo(
    () =>
      searchedTasks
        .filter((task) => {
          if (statusFilter === "open") return !task.completed;
          if (statusFilter === "done") return task.completed;
          return true;
        })
        .sort((a, b) => Number(a.completed) - Number(b.completed)),
    [searchedTasks, statusFilter],
  );

  const currentList = view.startsWith("list:")
    ? lists.find((list) => list.id === view.slice(5)) ?? null
    : null;
  const panelTitle = currentList
    ? currentList.name
    : view === "today"
      ? "今日清单"
      : view === "upcoming"
        ? "即将到来"
        : view === "completed"
          ? "完成记录"
          : "收集箱";
  const panelSubtitle = query.trim()
    ? `找到 ${visibleTasks.length} 项与“${query.trim()}”有关的内容`
    : currentList
      ? "把属于这个清单的事，放在同一片视野里。"
      : view === "today"
        ? "按自己的节奏来，先做好眼前这一件。"
        : view === "upcoming"
          ? "提前看见下一步，但不必现在就出发。"
          : view === "completed"
            ? "这些事，已经被你好好完成了。"
            : "先放进来，不急着决定什么时候做。";
  const pageTitle = currentList
    ? currentList.name
    : view === "today"
      ? "今日工作台"
      : view === "upcoming"
        ? "即将到来"
        : view === "completed"
          ? "已完成"
          : "收集箱";
  const pageTagline = currentList
    ? "这个清单里的所有进度，都收在同一片视野里"
    : view === "today"
      ? "今天也按自己的节奏来"
      : view === "upcoming"
        ? "把目光放远一点，给准备留出时间"
        : view === "completed"
          ? "回头看看，你已经走了这么远"
          : "先收下来，整理可以稍后进行";

  const showToast = (
    message: string,
    options?: Pick<ToastState, "kind" | "undo">,
  ) => setToast({ id: Date.now(), message, ...options });

  const navigate = (nextView: View) => {
    setView(nextView);
    setStatusFilter("all");
  };

  const openComposer = () => {
    if (view === "inbox") {
      requestAnimationFrame(() =>
        document
          .querySelector<HTMLInputElement>('[aria-label="新的收集箱事项"]')
          ?.focus(),
      );
      return;
    }
    if (view === "upcoming" || view === "completed") {
      setView("today");
      setStatusFilter("all");
    }
    if (!composerOpen) {
      setComposerListId(currentList?.id ?? lists[0]?.id ?? "");
      setComposerOpen(true);
    } else {
      composerInputRef.current?.focus();
    }
  };

  const handleCreateList = async (input: CreateListInput) => {
    try {
      const next = await createList(input);
      const created = next.lists.find((list) => list.name === input.name);
      if (created) navigate(`list:${created.id}`);
      showToast(`已新建清单「${input.name}」`);
      return true;
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "清单创建失败",
        { kind: "error" },
      );
      return false;
    }
  };

  const handleToggleTask = async (task: Task) => {
    const willComplete = !task.completed;
    try {
      await setTaskCompleted(task.id, willComplete);
      if (willComplete) {
        const remaining = tasks.filter(
          (item) => !item.completed && item.id !== task.id,
        );
        const next =
          remaining.find((item) => item.when === "today") ?? remaining[0];
        if (activeTaskId === task.id || activeTaskId === null) {
          setActiveTaskId(next?.id ?? null);
        }
        const shortTitle =
          task.title.length > 16 ? `${task.title.slice(0, 16)}…` : task.title;
        showToast(`已完成「${shortTitle}」`, {
          undo: async () => {
            try {
              await setTaskCompleted(task.id, false);
              setActiveTaskId(task.id);
              showToast("已撤销完成");
            } catch (caught) {
              showToast(
                caught instanceof Error ? caught.message : "撤销失败",
                { kind: "error" },
              );
            }
          },
        });
      } else {
        setActiveTaskId(task.id);
        showToast("已移回待完成");
      }
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "任务状态没有保存",
        { kind: "error" },
      );
    }
  };

  const handleToggleStep = async (step: TaskStep) => {
    try {
      await setStepCompleted(step.id, !step.done);
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "步骤状态没有保存",
        { kind: "error" },
      );
    }
  };

  const handleAddTask = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const title = composerTitle.trim();
    if (!title) {
      showToast("请先写下任务名称", { kind: "error" });
      composerInputRef.current?.focus();
      return;
    }
    if (pending.has("create-task")) return;
    const when: When =
      view === "upcoming" ? "tomorrow" : view === "inbox" ? "inbox" : "today";
    const listId = currentList?.id ?? composerListId ?? lists[0]?.id;
    if (!listId) return;
    try {
      const next = await createTask({
        title,
        listId,
        when,
        priority: composerPriority,
        time: composerTime || null,
        endTime: composerTime ? composerEndTime || null : null,
        note: null,
        resources: composerResources.filter((resource) =>
          resource.target.trim(),
        ),
        createFolder: composerCreateFolder,
      });
      const created = next.tasks.find(
        (task) => !tasks.some((existing) => existing.id === task.id),
      );
      if (view === "completed") setView("today");
      setStatusFilter("all");
      setActiveTaskId(created?.id ?? null);
      setComposerTitle("");
      setComposerTime("");
      setComposerEndTime("");
      setComposerPriority("medium");
      setComposerResources([]);
      setComposerCreateFolder(false);
      setComposerOpen(false);
      showToast("新任务已保存到 PostgreSQL");
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "任务没有保存",
        { kind: "error" },
      );
    }
  };

  const cancelComposer = () => {
    setComposerOpen(false);
    setComposerTitle("");
    setComposerTime("");
    setComposerEndTime("");
    setComposerResources([]);
    setComposerCreateFolder(false);
  };

  const focusPriorityTask = (task: Task) => {
    navigate("today");
    setActiveTaskId(task.id);
  };

  const openTaskNote = (taskId: string) => {
    setActiveTaskId(taskId);
    setNoteTaskId(taskId);
  };

  const requestDelete = (
    target:
      | { kind: "task"; task: Task }
      | { kind: "list"; list: TaskList },
  ) => {
    setDeleteError(null);
    setDeleteTarget(target);
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      if (deleteTarget.kind === "task") {
        const task = deleteTarget.task;
        const next = await deleteTask(task.id);
        if (isTauri) {
          void emitTo("note", "note:task-deleted", {
            taskId: task.id,
          }).catch(() => undefined);
        }
        if (noteTaskId === task.id) setNoteTaskId(null);
        if (activeTaskId === task.id || activeTaskId === null) {
          const remaining = next.tasks.filter((item) => !item.completed);
          const nextActive =
            remaining.find((item) => item.when === "today") ?? remaining[0];
          setActiveTaskId(nextActive?.id ?? null);
        }
        const shortTitle =
          task.title.length > 16 ? `${task.title.slice(0, 16)}…` : task.title;
        showToast(`已删除「${shortTitle}」及对应记录文件`);
      } else {
        const list = deleteTarget.list;
        const next = await deleteList(list.id);
        if (view === `list:${list.id}`) navigate("today");
        const deletedTaskIds = new Set(
          tasks
            .filter((task) => task.listId === list.id)
            .map((task) => task.id),
        );
        if (isTauri) {
          for (const taskId of deletedTaskIds) {
            void emitTo("note", "note:task-deleted", { taskId }).catch(
              () => undefined,
            );
          }
        }
        if (noteTaskId && deletedTaskIds.has(noteTaskId)) setNoteTaskId(null);
        if (activeTaskId && deletedTaskIds.has(activeTaskId)) {
          const remaining = next.tasks.filter((item) => !item.completed);
          const nextActive =
            remaining.find((item) => item.when === "today") ?? remaining[0];
          setActiveTaskId(nextActive?.id ?? null);
        }
        showToast(`已删除清单「${list.name}」及其中的任务与记录文件`);
      }
      setDeleteTarget(null);
    } catch (caught) {
      setDeleteError(caught instanceof Error ? caught.message : "删除失败，请稍后重试");
    } finally {
      setDeleting(false);
    }
  };

  const emptyState = (() => {
    if (query.trim()) {
      return {
        title: "没有找到匹配的任务",
        body: "换个关键词，或清空搜索再看一次。",
        action: "清空搜索",
        onAction: () => setQuery(""),
      };
    }
    if (statusFilter === "done") {
      return {
        title: "这里还没有完成记录",
        body: "完成一件小事后，它会安静地出现在这里。",
        action: "看看待完成",
        onAction: () => setStatusFilter("open"),
      };
    }
    if (view === "completed") {
      return {
        title: "还没有完成的事",
        body: "不用急着填满，先从眼前最想推进的一件开始。",
        action: "回到今天",
        onAction: () => navigate("today"),
      };
    }
    return {
      title: currentList ? "这个清单还很轻" : "这里暂时空着",
      body: "给这里放一件想做的事，让思绪有个落点。",
      action: "添加一件",
      onAction: openComposer,
    };
  })();

  const { prompt: duePrompt, respond: respondToDuePrompt } = useDueReminders({
    tasks,
    ready: status === "ready",
    onStart: (taskId) => {
      setView("today");
      setStatusFilter("all");
      setActiveTaskId(taskId);
      setNoteTaskId(taskId);
    },
    onOpenFromTray: (taskId) => {
      if (!tasks.some((task) => task.id === taskId)) return;
      setView("today");
      setStatusFilter("all");
      setActiveTaskId(taskId);
      setNoteTaskId(taskId);
    },
  });

  const openEditTask = (task: Task) => setEditTaskId(task.id);

  const handleOpenResource = async (task: Task, resource: TaskResource) => {
    try {
      await todoApi.openTaskResource(task.id, resource.id);
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "无法打开关联资源",
        { kind: "error" },
      );
    }
  };

  const saveTaskEdits = async (
    input: Omit<UpdateTaskInput, "taskId">,
  ): Promise<string | null> => {
    if (!editTask) return "没有找到要编辑的任务";
    try {
      await updateTask({ taskId: editTask.id, ...input });
      const shortTitle =
        input.title.length > 16 ? `${input.title.slice(0, 16)}…` : input.title;
      setEditTaskId(null);
      showToast(`已更新任务「${shortTitle}」`);
      return null;
    } catch (caught) {
      return caught instanceof Error ? caught.message : "任务没有保存";
    }
  };

  const saveListEdits = async (name: string, color: string) => {
    if (!editList) return "没有找到要编辑的清单";
    try {
      await updateList(editList.id, name, color);
      setEditList(null);
      showToast(`已更新清单「${name}」`);
      return null;
    } catch (caught) {
      return caught instanceof Error ? caught.message : "清单没有保存";
    }
  };

  const captureInboxTask = async (title: string, listId: string) => {
    try {
      await createTask({
        title,
        listId,
        when: "inbox",
        priority: "low",
        time: null,
        endTime: null,
        note: null,
        resources: [],
        createFolder: false,
      });
      showToast("已收进收集箱");
      return true;
    } catch (caught) {
      showToast(
        caught instanceof Error ? caught.message : "没有收进收集箱",
        { kind: "error" },
      );
      return false;
    }
  };

  if (status !== "ready") {
    return (
      <ConnectionGate
        status={status === "error" ? "error" : "loading"}
        error={error}
        onRetry={() => void refresh()}
      />
    );
  }

  const isTodayLayout = view === "today" || view.startsWith("list:");

  return (
    <div className="app-shell">
      <Sidebar
        tasks={tasks}
        lists={lists}
        view={view}
        onNavigate={navigate}
        onCreateList={handleCreateList}
        onDeleteList={(list) => requestDelete({ kind: "list", list })}
        onEditList={setEditList}
      />
      <div className="workspace">
        <Topbar
          title={pageTitle}
          tagline={pageTagline}
          query={query}
          onQueryChange={setQuery}
          searchRef={searchRef}
          onNewTask={openComposer}
          danmakuEnabled={danmaku.settings.enabled}
          onOpenDanmaku={() => setDanmakuOpen(true)}
        />
        <MobileLists lists={lists} view={view} onNavigate={navigate} />
        <main
          className={`content-grid ${
            isTodayLayout ? "today-layout" : `view-layout view-${view}`
          }`}
        >
          {isTodayLayout ? (
            <>
              <div className="center-column">
                <DayBrief
                  todayTasks={todayTasks}
                  completedToday={completedToday}
                  nextTask={nextTask}
                  lists={lists}
                />
                <TaskPanel
                  title={panelTitle}
                  subtitle={panelSubtitle}
                  tasks={visibleTasks}
                  lists={lists}
                  statusFilter={statusFilter}
                  filterCounts={filterCounts}
                  selectedTaskId={selectedTask?.id ?? null}
                  pending={pending}
                  emptyState={emptyState}
                  onStatusFilter={setStatusFilter}
                  onSelectTask={openTaskNote}
                  onToggleTask={(task) => void handleToggleTask(task)}
                  onEditTask={openEditTask}
                  onDeleteTask={(task) => requestDelete({ kind: "task", task })}
                  composerOpen={composerOpen}
                  composerTitle={composerTitle}
                  onComposerTitle={setComposerTitle}
                  composerListId={composerListId || lists[0]?.id || ""}
                  onComposerList={setComposerListId}
                  lockedListId={currentList?.id ?? null}
                  composerTime={composerTime}
                  onComposerTime={setComposerTime}
                  composerEndTime={composerEndTime}
                  onComposerEndTime={setComposerEndTime}
                  composerPriority={composerPriority}
                  onComposerPriority={setComposerPriority}
                  composerResources={composerResources}
                  onComposerResources={setComposerResources}
                  composerCreateFolder={composerCreateFolder}
                  onComposerCreateFolder={setComposerCreateFolder}
                  onSubmitTask={(event) => void handleAddTask(event)}
                  onCancelComposer={cancelComposer}
                  creatingTask={pending.has("create-task")}
                  composerInputRef={composerInputRef}
                />
              </div>
              <RightRail
                selectedTask={selectedTask}
                selectedList={selectedList}
                todayTasks={todayTasks}
                completedToday={completedToday}
                pending={pending}
                onToggleStep={(step) => void handleToggleStep(step)}
                onCompleteTask={(task) => void handleToggleTask(task)}
                onOpenResource={(task, kind) =>
                  void handleOpenResource(task, kind)
                }
                onFocusPriority={focusPriorityTask}
              />
            </>
          ) : view === "upcoming" ? (
            <UpcomingWorkspace
              tasks={visibleTasks}
              lists={lists}
              pending={pending}
              emptyTitle={query.trim() ? "没有找到相关计划" : "未来暂时很轻"}
              emptyBody={
                query.trim()
                  ? "换个关键词，或到今日工作台新建一条安排。"
                  : "把明天或以后想做的事放进这里，提前看见方向。"
              }
              onOpenTask={openTaskNote}
              onToggleTask={(task) => void handleToggleTask(task)}
              onEditTask={openEditTask}
              onDeleteTask={(task) => requestDelete({ kind: "task", task })}
            />
          ) : view === "completed" ? (
            <CompletedWorkspace
              tasks={visibleTasks}
              allTasks={tasks}
              lists={lists}
              pending={pending}
              todayTasks={todayTasks}
              completedToday={completedToday}
              onOpenTask={openTaskNote}
              onRestoreTask={(task) => void handleToggleTask(task)}
              onEditTask={openEditTask}
              onDeleteTask={(task) => requestDelete({ kind: "task", task })}
            />
          ) : (
            <InboxWorkspace
              tasks={visibleTasks}
              lists={lists}
              pending={pending}
              onCapture={captureInboxTask}
              onOpenTask={openTaskNote}
              onCompleteTask={(task) => void handleToggleTask(task)}
              onEditTask={openEditTask}
              onDeleteTask={(task) => requestDelete({ kind: "task", task })}
            />
          )}
        </main>
      </div>
      <MobileNav view={view} onNavigate={navigate} />
      {!isTauri ? (
        <DanmakuOverlay
          messages={danmaku.messages}
          onDone={danmaku.removeMessage}
        />
      ) : null}
      {noteTask ? (
        <NoteDrawer
          task={noteTask}
          list={noteTaskList}
          onClose={() => setNoteTaskId(null)}
          onOpenResource={(task, kind) =>
            void handleOpenResource(task, kind)
          }
        />
      ) : null}
      {deleteTarget ? (
        <DeleteConfirmDialog
          eyebrow={deleteTarget.kind === "task" ? "删除任务" : "删除清单"}
          title={
            deleteTarget.kind === "task"
              ? `删除「${deleteTarget.task.title}」？`
              : `删除清单「${deleteTarget.list.name}」？`
          }
          description={
            deleteTarget.kind === "task"
              ? "这条任务及其中的所有步骤会从 PostgreSQL 永久删除，任务所属的目录也会被清理。"
              : `这个清单中的 ${
                  tasks.filter((task) => task.listId === deleteTarget.list.id).length
                } 条任务及其步骤会一并从 PostgreSQL 永久删除，清单下的所有记录目录也会被清理。`
          }
          confirmLabel={
            deleteTarget.kind === "task" ? "删除任务" : "删除清单及任务"
          }
          busy={deleting}
          error={deleteError}
          onCancel={() => {
            if (deleting) return;
            setDeleteTarget(null);
            setDeleteError(null);
          }}
          onConfirm={() => void confirmDelete()}
        />
      ) : null}
      {editList ? (
        <EditListDialog
          list={editList}
          onClose={() => setEditList(null)}
          onSave={saveListEdits}
        />
      ) : null}
      {editTask ? (
        <EditTaskDialog
          key={editTask.id}
          task={editTask}
          lists={lists}
          onClose={() => setEditTaskId(null)}
          onSave={saveTaskEdits}
        />
      ) : null}
      {danmakuOpen ? (
        <DanmakuSettingsDialog
          settings={danmaku.settings}
          onClose={() => setDanmakuOpen(false)}
          onPreview={(style) => {
            if (isTauri) {
              void emitTo("danmaku", "danmaku:preview", { style }).catch(
                () => undefined,
              );
            } else {
              danmaku.preview(style);
            }
          }}
          onSave={(next) => {
            danmaku.updateSettings(next);
            setDanmakuOpen(false);
            if (isTauri) {
              void emitTo("danmaku", "danmaku:settings", next).catch(
                () => undefined,
              );
            }
            showToast(next.enabled ? "弹幕提醒已开启" : "弹幕提醒已关闭");
          }}
        />
      ) : null}
      {duePrompt ? (
        <DuePromptDialog prompt={duePrompt} onRespond={respondToDuePrompt} />
      ) : null}
      {toast ? <Toast toast={toast} onDismiss={() => setToast(null)} /> : null}
    </div>
  );
}
