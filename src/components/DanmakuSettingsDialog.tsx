import { Check, MessageSquareText, Play, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
  DANMAKU_MAX_INTERVAL,
  DANMAKU_MIN_INTERVAL,
  DANMAKU_PACES,
  DANMAKU_STYLES,
  type DanmakuSettings,
  type DanmakuStyle,
} from "../domain/danmaku";

interface DanmakuSettingsDialogProps {
  settings: DanmakuSettings;
  onClose: () => void;
  onSave: (settings: DanmakuSettings) => void;
  onPreview: (style: DanmakuStyle) => void;
}

export function DanmakuSettingsDialog({
  settings,
  onClose,
  onSave,
  onPreview,
}: DanmakuSettingsDialogProps) {
  const [draft, setDraft] = useState(settings);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onSave(draft);
  };

  return (
    <div
      className="storage-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="storage-dialog danmaku-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="danmaku-title"
      >
        <header className="storage-head">
          <span className="storage-icon" aria-hidden="true">
            <MessageSquareText size={21} />
          </span>
          <div>
            <span className="eyebrow">弹幕提醒</span>
            <h2 id="danmaku-title">弹幕设置</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="关闭弹幕设置">
            <X size={18} aria-hidden="true" />
          </button>
        </header>
        <form onSubmit={submit}>
          <p className="storage-description">
            未完成的任务会时不时化作弹幕飘过屏幕，提醒你回来完成眼前这一件。
          </p>

          <label className="danmaku-toggle">
            <span className="danmaku-toggle-copy">
              <strong>开启弹幕提醒</strong>
              <small>关闭后不再自动弹出弹幕</small>
            </span>
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(event) =>
                setDraft({ ...draft, enabled: event.target.checked })
              }
              aria-label="开启弹幕提醒"
            />
            <span className="danmaku-switch" aria-hidden="true" />
          </label>

          <div className="danmaku-section-head">
            <span>弹幕风格</span>
            <small>选择你喜欢的提醒样子</small>
          </div>
          <div
            className="danmaku-style-grid"
            role="radiogroup"
            aria-label="弹幕风格"
          >
            {DANMAKU_STYLES.map((style) => {
              const active = draft.style === style.id;
              return (
                <button
                  type="button"
                  key={style.id}
                  role="radio"
                  aria-checked={active}
                  className={`danmaku-style-card ${active ? "active" : ""}`}
                  onClick={() => setDraft({ ...draft, style: style.id })}
                >
                  <span className="danmaku-style-top">
                    <strong>{style.label}</strong>
                    <i aria-hidden="true">
                      {active ? <Check size={12} strokeWidth={3} /> : null}
                    </i>
                  </span>
                  <span className="danmaku-style-desc">
                    {style.description}
                  </span>
                  <span className={`danmaku-sample danmaku-${style.id}`}>
                    {style.sample}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="danmaku-section-head">
            <span>弹幕节奏</span>
            <small>多久出现一次</small>
          </div>
          <div
            className="danmaku-pace"
            role="radiogroup"
            aria-label="弹幕节奏"
          >
            {DANMAKU_PACES.map((pace) => (
              <button
                type="button"
                key={pace.id}
                role="radio"
                aria-checked={draft.pace === pace.id}
                className={draft.pace === pace.id ? "active" : ""}
                onClick={() => setDraft({ ...draft, pace: pace.id })}
              >
                <strong>{pace.label}</strong>
                <small>{pace.description}</small>
              </button>
            ))}
          </div>
          {draft.pace === "custom" ? (
            <label className="danmaku-interval">
              <span>自定义间隔</span>
              <div className="danmaku-interval-input">
                <input
                  type="number"
                  min={DANMAKU_MIN_INTERVAL}
                  max={DANMAKU_MAX_INTERVAL}
                  step={1}
                  value={draft.intervalSeconds}
                  onChange={(event) => {
                    const raw = Number(event.target.value);
                    const next = Number.isFinite(raw)
                      ? Math.min(
                          DANMAKU_MAX_INTERVAL,
                          Math.max(DANMAKU_MIN_INTERVAL, Math.round(raw)),
                        )
                      : DANMAKU_MIN_INTERVAL;
                    setDraft({ ...draft, intervalSeconds: next });
                  }}
                  aria-label="自定义弹幕间隔秒数"
                />
                <span>秒一条</span>
              </div>
              <small>
                范围 {DANMAKU_MIN_INTERVAL}–{DANMAKU_MAX_INTERVAL} 秒，
                弹幕会在其他软件之上全屏飘过。
              </small>
            </label>
          ) : null}

          <footer className="storage-actions danmaku-actions">
            <button
              type="button"
              className="danmaku-preview"
              onClick={() => onPreview(draft.style)}
            >
              <Play size={14} aria-hidden="true" />
              预览弹幕
            </button>
            <button type="button" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="storage-confirm">
              <Check size={15} aria-hidden="true" />
              保存设置
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
