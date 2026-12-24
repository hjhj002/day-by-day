import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Inbox,
  Leaf,
  Plus,
  Pencil,
  Sun,
  Trash2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { FormEvent, KeyboardEvent } from "react";
import type {
  CreateListInput,
  Task,
  TaskList,
  View,
} from "../domain/todo";
import { BrandMark } from "./BrandMark";
import { navCount } from "./Navigation";

const NAV_ITEMS = [
  { id: "today" as const, label: "今日工作台", icon: Sun },
  { id: "upcoming" as const, label: "即将到来", icon: CalendarDays },
  { id: "completed" as const, label: "已完成", icon: CheckCircle2 },
  { id: "inbox" as const, label: "收集箱", icon: Inbox },
];

interface SidebarProps {
  tasks: Task[];
  lists: TaskList[];
  view: View;
  onNavigate: (view: View) => void;
  onCreateList: (input: CreateListInput) => Promise<boolean>;
  onDeleteList: (list: TaskList) => void;
  onEditList: (list: TaskList) => void;
}

export function Sidebar({
  tasks,
  lists,
  view,
  onNavigate,
  onCreateList,
  onDeleteList,
  onEditList,
}: SidebarProps) {
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState("");
  const [saving, setSaving] = useState(false);
  const listInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (addingList) {
      requestAnimationFrame(() => listInputRef.current?.focus());
    }
  }, [addingList]);

  const submitList = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newListName.trim();
    if (!name || saving) return;
    setSaving(true);
    const colors = ["#78e5ad", "#f0c66d", "#7fb6e5", "#d4a0e8", "#ea9b82"];
    const created = await onCreateList({
      name,
      color: colors[lists.length % colors.length],
    });
    setSaving(false);
    if (created) {
      setNewListName("");
      setAddingList(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Escape") {
      setAddingList(false);
      setNewListName("");
    }
  };

  return (
    <aside className="sidebar">
      <button
        className="brand"
        type="button"
        onClick={() => onNavigate("today")}
        aria-label="回到今日工作台"
      >
        <BrandMark />
        <span className="brand-copy">
          <strong>Day by Day</strong>
          <small>把今天过得具体一点</small>
        </span>
      </button>

      <div className="sidebar-scroll">
        <nav className="nav-group" aria-label="工作台导航">
          <p className="nav-label">工作台</p>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const count = navCount(tasks, item.id);
            return (
              <button
                className={`nav-item ${view === item.id ? "active" : ""}`}
                data-view={item.id}
                type="button"
                key={item.id}
                aria-current={view === item.id ? "page" : undefined}
                onClick={() => onNavigate(item.id)}
                title={item.label}
              >
                <Icon size={18} strokeWidth={1.8} aria-hidden="true" />
                <span className="nav-text">{item.label}</span>
                {count !== null && count > 0 ? (
                  <span className="nav-count">{count}</span>
                ) : null}
              </button>
            );
          })}
        </nav>

        <nav className="nav-group lists-group" aria-label="我的清单">
          <div className="list-heading">
            <p className="nav-label">我的清单</p>
            <button
              className="icon-button"
              type="button"
              aria-label="新建清单"
              title="新建清单"
              onClick={() => setAddingList((open) => !open)}
            >
              <Plus size={16} aria-hidden="true" />
            </button>
          </div>
          {addingList ? (
            <form className="new-list-form" onSubmit={submitList}>
              <input
                ref={listInputRef}
                value={newListName}
                onChange={(event) => setNewListName(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="清单名称"
                aria-label="新清单名称"
                maxLength={12}
                disabled={saving}
              />
              <button type="submit" aria-label="保存新清单" disabled={saving}>
                <ArrowUpRight size={15} aria-hidden="true" />
              </button>
            </form>
          ) : null}
          {lists.map((list) => {
            const listView: View = `list:${list.id}`;
            const openCount = tasks.filter(
              (task) => task.listId === list.id && !task.completed,
            ).length;
              return (
                <div className="sidebar-list-row" key={list.id}>
                  <button
                    className={`nav-item list-item ${view === listView ? "active" : ""}`}
                    type="button"
                    aria-current={view === listView ? "page" : undefined}
                    onClick={() => onNavigate(listView)}
                    title={list.name}
                  >
                    <span
                      className="list-dot"
                      style={{ backgroundColor: list.color }}
                      aria-hidden="true"
                    />
                    <span className="nav-text">{list.name}</span>
                    {openCount > 0 ? (
                      <span className="nav-count">{openCount}</span>
                    ) : null}
                  </button>
                  <button
                    type="button"
                    className="list-edit"
                    onClick={() => onEditList(list)}
                    aria-label={`编辑清单「${list.name}」`}
                    title={`编辑清单「${list.name}」`}
                  >
                    <Pencil size={13} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="list-delete"
                    onClick={() => onDeleteList(list)}
                    disabled={lists.length <= 1}
                    aria-label={`删除清单「${list.name}」`}
                    title={
                      lists.length <= 1
                        ? "至少需要保留一个清单"
                        : `删除清单「${list.name}」`
                    }
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              );
          })}
        </nav>
      </div>

      <div className="sidebar-footer">
        <Leaf size={17} aria-hidden="true" />
        <div>
          <span>慢慢来，也是一种进度。</span>
          <small>PostgreSQL · 本地 Markdown</small>
        </div>
      </div>
    </aside>
  );
}
