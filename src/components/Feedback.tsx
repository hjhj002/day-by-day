import { AlertCircle, Check } from "lucide-react";
import { BrandMark } from "./BrandMark";

export interface ToastState {
  id: number;
  message: string;
  kind?: "success" | "error";
  undo?: () => void | Promise<void>;
}

interface ToastProps {
  toast: ToastState;
  onDismiss: () => void;
}

export function Toast({ toast, onDismiss }: ToastProps) {
  return (
    <div
      className={`toast ${toast.kind === "error" ? "error" : ""}`}
      role={toast.kind === "error" ? "alert" : "status"}
      aria-live={toast.kind === "error" ? "assertive" : "polite"}
      key={toast.id}
    >
      <span className="toast-check" aria-hidden="true">
        {toast.kind === "error" ? (
          <AlertCircle size={15} strokeWidth={2.4} />
        ) : (
          <Check size={14} strokeWidth={2.8} />
        )}
      </span>
      <span>{toast.message}</span>
      {toast.undo ? (
        <button
          type="button"
          onClick={async () => {
            await toast.undo?.();
            onDismiss();
          }}
        >
          撤销
        </button>
      ) : null}
    </div>
  );
}

interface ConnectionGateProps {
  status: "loading" | "error";
  error: string | null;
  onRetry: () => void;
}

export function ConnectionGate({
  status,
  error,
  onRetry,
}: ConnectionGateProps) {
  return (
    <main className="app-gate">
      <div className="gate-brand">
        <BrandMark />
        <span>Day by Day</span>
      </div>
      <section className="gate-card" aria-live="polite">
        <span className="eyebrow">Rust service · PostgreSQL</span>
        {status === "loading" ? (
          <>
            <span className="gate-loader" aria-hidden="true" />
            <h1>正在整理今天的清单</h1>
            <p>通过 Rust 服务读取 PostgreSQL 中的任务与步骤。</p>
          </>
        ) : (
          <>
            <span className="gate-error-icon" aria-hidden="true">
              <AlertCircle size={24} strokeWidth={1.8} />
            </span>
            <h1>暂时连不上数据库</h1>
            <p>{error ?? "请确认 PostgreSQL 已启动，然后重新连接。"}</p>
            <button type="button" onClick={onRetry}>
              重新连接
            </button>
          </>
        )}
      </section>
    </main>
  );
}
