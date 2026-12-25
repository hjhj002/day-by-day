import {
  ArrowUpRight,
  Check,
  Inbox,
  NotebookPen,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import type { Task, TaskList } from "../domain/todo";

interface InboxWorkspaceProps {
  tasks: Task[];
  lists: TaskList[];
  pending: Set<string>;
  onCapture: (title: string, listId: string) => Promise<boolean>;
  onOpenTask: (taskId: string) => void;
  onCompleteTask: (task: Task) => void;
  onEditTask: (task: Task) => void;
  onDeleteTask: (task: Task) => void;
}

export function InboxWorkspace({
  tasks,
  lists,
  pending,
  onCapture,
  onOpenTask,
  onCompleteTask,
  onEditTask,
  onDeleteTask,
}: InboxWorkspaceProps) {
  const [title, setTitle] = useState("");
  const [listId, setListId] = useState(lists[0]?.id ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const creating = pending.has("create-task") || saving;

  useEffect(() => {
    if (!lists.some((list) => list.id === listId)) {
      setListId(lists[0]?.id ?? "");
    }
  }, [listId, lists]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (creating) return;
    if (!title.trim()) {
      setError("先写下一句话，再收进来");
      return;
    }
    if (!listId) {
      setError("请先创建一个清单");
      return;
    }
    setError(null);
    setSaving(true);
    const created = await onCapture(title.trim(), listId);
    setSaving(false);
    if (created) setTitle("");
  };

  const distribution = lists
    .map((list) => ({
      ...list,
      count: tasks.filter((task) => task.listId === list.id).length,
    }))
    .filter((item) => item.count > 0);

  return (
    <>
      <div className="view-main inbox-main">
        <section className="inbox-capture">
          <div className="inbox-capture-head">
            <span className="inbox-tray-icon" aria-hidden="true">
              <Inbox size={22} />
            </span>
            <div>
              <span className="eyebrow">随时捕捉</span>
              <h2>先放进来，不急着决定什么时候做。</h2>
            </div>
          </div>
          <form onSubmit={submit}>
            <input
              value={title}
              onChange={(event) => {
                setTitle(event.target.value);
                setError(null);
              }}
              placeholder="脑子里闪过了什么？先写一句话…"
              aria-label="新的收集箱事项"
              maxLength={60}
              disabled={creating}
              aria-invalid={Boolean(error)}
            />
            <select
              value={listId}
              onChange={(event) => setListId(event.target.value)}
              aria-label="归属清单"
              disabled={creating}
            >
              {lists.map((list) => (
                <option value={list.id} key={list.id}>
                  {list.name}
                </option>
              ))}
            </select>
            <button type="submit" disabled={creating}>
              <Plus size={16} aria-hidden="true" />
              {creating ? "收起中" : "收进来"}
            </button>
          </form>
          {error ? (
            <p className="inbox-capture-error" role="alert">{error}</p>
          ) : (
            <p>这里不要求日期、优先级或完整描述。先留住念头，整理是之后的事。</p>
          )}
        </section>

        <section className="inbox-desk" aria-labelledby="inbox-desk-title">
          <header className="inbox-desk-head">
            <div>
              <span className="eyebrow">待整理</span>
              <h2 id="inbox-desk-title">一张还没被安排的便签</h2>
            </div>
            <span>{tasks.length} 条念头</span>
          </header>
          {tasks.length > 0 ? (
            <div className="inbox-notes">
              {tasks.map((task, index) => {
                const list = lists.find((item) => item.id === task.listId);
                return (
                  <article
                    className="inbox-note"
                    key={task.id}
                    style={{ animationDelay: `${index * 55}ms` }}
                  >
                    <div className="inbox-note-top">
                      <span className="inbox-note-pin" aria-hidden="true" />
                      <span>尚未排期</span>
                      <div>
                        <button
                          type="button"
                          onClick={() => onCompleteTask(task)}
                          disabled={pending.has(`task:${task.id}`)}
                          aria-label={`完成「${task.title}」`}
                          title="直接完成"
                        >
                          <Check size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditTask(task)}
                          aria-label={`编辑任务「${task.title}」`}
                          title="编辑"
                        >
                          <Pencil size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteTask(task)}
                          aria-label={`删除任务「${task.title}」`}
                          title="删除"
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="inbox-note-body"
                      onClick={() => onOpenTask(task.id)}
                    >
                      <strong>{task.title}</strong>
                      <p>
                        {task.note ??
                          "还没有补充说明。点开它，可以写下一点上下文或下一步线索。"}
                      </p>
                      <span>
                        <i
                          className="list-dot"
                          style={{
                            backgroundColor: list?.color ?? "var(--muted)",
                          }}
                          aria-hidden="true"
                        />
                        {list?.name ?? "未分类"}
                        <em>
                          <NotebookPen size={12} aria-hidden="true" />
                          写下记录
                        </em>
                      </span>
                    </button>
                    <ArrowUpRight
                      className="inbox-note-arrow"
                      size={16}
                      aria-hidden="true"
                    />
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="view-empty">
              <span className="view-empty-icon" aria-hidden="true">
                <Sparkles size={25} />
              </span>
              <h3>收件台现在是空的</h3>
              <p>有念头时随时丢进来，没有时就让这里安静着。</p>
            </div>
          )}
        </section>
      </div>

      <aside className="view-rail inbox-rail" aria-label="收集箱说明">
        <section className="inbox-guide">
          <span className="eyebrow">收件原则</span>
          <h3>收集不是承诺，<br />只是别让想法掉在地上。</h3>
          <ul>
            <li>
              <span>01</span>
              一句话就能捕捉，不要求完整。
            </li>
            <li>
              <span>02</span>
              不急着设时间，也不急着判断值不值得。
            </li>
            <li>
              <span>03</span>
              每周留十分钟，把便签变成真正的安排。
            </li>
          </ul>
        </section>
        <section className="inbox-sources">
          <div className="rail-heading">
            <div>
              <span className="eyebrow">念头来自哪里</span>
              <h2>收纳分布</h2>
            </div>
          </div>
          {distribution.length > 0 ? (
            <div className="inbox-source-list">
              {distribution.map((item) => (
                <span key={item.id}>
                  <i style={{ backgroundColor: item.color }} aria-hidden="true" />
                  {item.name}
                  <strong>{item.count}</strong>
                </span>
              ))}
            </div>
          ) : (
            <p>第一条念头放进来后，这里会显示它属于哪个清单。</p>
          )}
        </section>
      </aside>
    </>
  );
}
