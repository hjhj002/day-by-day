import type { CSSProperties } from "react";
import type { DanmakuMessage } from "../domain/danmaku";

interface DanmakuOverlayProps {
  messages: DanmakuMessage[];
  onDone: (id: number) => void;
}

export function DanmakuOverlay({ messages, onDone }: DanmakuOverlayProps) {
  if (messages.length === 0) return null;
  return (
    <div className="danmaku-layer" aria-hidden="true">
      {messages.map((message) => (
        <span
          key={message.id}
          className={`danmaku-item danmaku-${message.style}`}
          style={
            {
              top: `${message.top}vh`,
              animationDuration: `${message.duration}s`,
              "--danmaku-scale": message.scale,
            } as CSSProperties
          }
          onAnimationEnd={() => onDone(message.id)}
        >
          {message.text}
        </span>
      ))}
    </div>
  );
}
