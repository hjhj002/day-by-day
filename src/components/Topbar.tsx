import { MessageSquareText, Plus, Search, X } from "lucide-react";
import type { RefObject } from "react";
import { BrandMark } from "./BrandMark";

interface TopbarProps {
  title: string;
  tagline: string;
  query: string;
  onQueryChange: (value: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  onNewTask: () => void;
  danmakuEnabled: boolean;
  onOpenDanmaku: () => void;
}

export function Topbar({
  title,
  tagline,
  query,
  onQueryChange,
  searchRef,
  onNewTask,
  danmakuEnabled,
  onOpenDanmaku,
}: TopbarProps) {
  const now = new Date();
  const weekday = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"][
    now.getDay()
  ];
  const dateLabel = `${now.getMonth() + 1}月${now.getDate()}日 · ${weekday}`;

  return (
    <header className="topbar">
      <div className="mobile-brand" aria-label="Day by Day">
        <BrandMark />
        <span>Day by Day</span>
      </div>
      <div className="page-heading">
        <h1>{title}</h1>
        <p>
          {dateLabel}
          <span className="heading-dot" aria-hidden="true">
            ·
          </span>
          {tagline}
        </p>
      </div>
      <div className="topbar-actions">
        <button
          type="button"
          className={`danmaku-trigger ${danmakuEnabled ? "active" : ""}`}
          onClick={onOpenDanmaku}
          aria-label="弹幕提醒设置"
          title={
            danmakuEnabled
              ? "弹幕提醒已开启 · 点击设置"
              : "弹幕提醒已关闭 · 点击设置"
          }
        >
          <MessageSquareText size={17} aria-hidden="true" />
          <span>弹幕</span>
        </button>
        <label className={`search-box ${query ? "has-query" : ""}`}>
          <Search size={17} strokeWidth={1.8} aria-hidden="true" />
          <span className="sr-only">搜索当前视图中的任务</span>
          <input
            ref={searchRef}
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="搜索任务"
            type="search"
            aria-label="搜索当前视图中的任务"
          />
          {query ? (
            <button
              type="button"
              className="clear-search"
              onClick={() => {
                onQueryChange("");
                searchRef.current?.focus();
              }}
              aria-label="清空搜索"
            >
              <X size={14} aria-hidden="true" />
            </button>
          ) : (
            <kbd aria-hidden="true">/</kbd>
          )}
        </label>
        <button className="primary-button" type="button" onClick={onNewTask}>
          <Plus size={18} strokeWidth={2.1} aria-hidden="true" />
          <span>新建任务</span>
        </button>
      </div>
    </header>
  );
}
