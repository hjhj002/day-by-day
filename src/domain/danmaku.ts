export type DanmakuStyle = "classic" | "neon" | "bubble" | "retro";
export type DanmakuPace = "calm" | "normal" | "lively" | "custom";

export interface DanmakuSettings {
  enabled: boolean;
  style: DanmakuStyle;
  pace: DanmakuPace;
  /** Seconds between messages when pace is "custom" (5–600). */
  intervalSeconds: number;
}

export interface DanmakuMessage {
  id: number;
  text: string;
  style: DanmakuStyle;
  top: number;
  duration: number;
  scale: number;
}

export const DANMAKU_STORAGE_KEY = "day-by-day:danmaku-settings";

export const DEFAULT_DANMAKU_SETTINGS: DanmakuSettings = {
  enabled: true,
  style: "classic",
  pace: "normal",
  intervalSeconds: 60,
};

export const DANMAKU_MIN_INTERVAL = 5;
export const DANMAKU_MAX_INTERVAL = 600;

export const DANMAKU_STYLES: Array<{
  id: DanmakuStyle;
  label: string;
  description: string;
  sample: string;
}> = [
  {
    id: "classic",
    label: "经典飘屏",
    description: "白字描边，像视频网站里的弹幕一样稳稳划过。",
    sample: "「年度复盘」还在等你完成",
  },
  {
    id: "neon",
    label: "霓虹灯牌",
    description: "青粉发光字，夜里也藏不住的提醒。",
    sample: "别忘了「用户访谈提纲」哦",
  },
  {
    id: "bubble",
    label: "柔和气泡",
    description: "半透明圆角气泡，轻盈地飘过屏幕。",
    sample: "「晨间书写」还有 2 步，慢慢来",
  },
  {
    id: "retro",
    label: "复古终端",
    description: "等宽绿字，像来自旧电脑的一条提醒。",
    sample: "> 今日任务尚未完成，请继续",
  },
];

export const DANMAKU_PACES: Array<{
  id: DanmakuPace;
  label: string;
  description: string;
}> = [
  { id: "calm", label: "悠闲", description: "每 45–90 秒一条" },
  { id: "normal", label: "适中", description: "每 20–42 秒一条" },
  { id: "lively", label: "活跃", description: "每 9–20 秒一条" },
  { id: "custom", label: "自定义", description: "按你设置的间隔出现" },
];
