import {
  CalendarDays,
  CheckCircle2,
  Inbox,
  Sun,
} from "lucide-react";
import type { ComponentType } from "react";
import type { NavView, Task, TaskList, View } from "../domain/todo";

const NAV_ITEMS: Array<{
  id: NavView;
  label: string;
  shortLabel: string;
  icon: ComponentType<{ size?: number; strokeWidth?: number }>;
}> = [
  { id: "today", label: "今日工作台", shortLabel: "今日", icon: Sun },
  { id: "upcoming", label: "即将到来", shortLabel: "即将到来", icon: CalendarDays },
  { id: "completed", label: "已完成", shortLabel: "已完成", icon: CheckCircle2 },
  { id: "inbox", label: "收集箱", shortLabel: "收集箱", icon: Inbox },
];

interface MobileNavProps {
  view: View;
  onNavigate: (view: View) => void;
}

export function MobileNav({ view, onNavigate }: MobileNavProps) {
  return (
    <nav className="mobile-nav" aria-label="移动端主要导航">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        return (
          <button
            type="button"
            key={item.id}
            className={view === item.id ? "active" : ""}
            data-view={item.id}
            aria-current={view === item.id ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <Icon size={20} strokeWidth={1.8} />
            <span>{item.shortLabel}</span>
          </button>
        );
      })}
    </nav>
  );
}

interface MobileListsProps {
  lists: TaskList[];
  view: View;
  onNavigate: (view: View) => void;
}

export function MobileLists({ lists, view, onNavigate }: MobileListsProps) {
  return (
    <div className="mobile-lists" aria-label="按清单查看">
      {lists.map((list) => {
        const listView: View = `list:${list.id}`;
        return (
          <button
            type="button"
            key={list.id}
            className={view === listView ? "active" : ""}
            onClick={() => onNavigate(listView)}
          >
            <span
              className="list-dot"
              style={{ backgroundColor: list.color }}
              aria-hidden="true"
            />
            {list.name}
          </button>
        );
      })}
    </div>
  );
}

export function navCount(tasks: Task[], id: NavView) {
  if (id === "today") {
    return tasks.filter((task) => task.when === "today" && !task.completed)
      .length;
  }
  if (id === "upcoming") {
    return tasks.filter(
      (task) =>
        (task.when === "tomorrow" || task.when === "later") && !task.completed,
    ).length;
  }
  if (id === "inbox") {
    return tasks.filter((task) => task.when === "inbox" && !task.completed)
      .length;
  }
  return null;
}
