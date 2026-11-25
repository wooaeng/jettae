// 다음 알림 시각 계산. 화면·기기 기능에 의존하지 않는 순수 함수만 둔다.

export type Settings = {
  intervalMin: number; // 배뇨 간격(분)
  wake: string; // "HH:MM" 기상 시각
  bed: string; // "HH:MM" 취침 시각
};

export type Reason = "normal" | "bed" | "wake" | "snooze";

export type NextAlarm = { at: number; reason: Reason };

export const DEFAULT_SETTINGS: Settings = { intervalMin: 120, wake: "07:00", bed: "22:30" };
export const MIN_INTERVAL = 30;
export const MAX_INTERVAL = 360;
export const INTERVAL_STEP = 15;
export const SNOOZE_MIN = 10;

/** base와 같은 날(dayOffset만큼 이동)의 hh:mm을 밀리초로 돌려준다. */
export function atTime(base: number, hhmm: string, dayOffset = 0): number {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(base);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/** 마지막 기록 + 간격을 기상·취침 시각 안으로 맞춘 다음 알림 시각. */
export function nextAlarm(lastMs: number, s: Settings): NextAlarm {
  const t = lastMs + s.intervalMin * 60_000;
  const wakeMs = atTime(t, s.wake);
  const bedMs = atTime(t, s.bed);
  if (t < wakeMs) return { at: wakeMs, reason: "wake" };
  if (t > bedMs) {
    const lastBed = atTime(lastMs, s.bed);
    if (lastMs < lastBed) return { at: lastBed, reason: "bed" };
    return { at: atTime(t, s.wake, 1), reason: "wake" };
  }
  return { at: t, reason: "normal" };
}

/** 미루기(snooze)까지 반영한 실제 알림 시각. 기록이 없으면 null. */
export function effectiveAlarm(
  log: number[],
  s: Settings,
  snoozeUntil: number | null,
): (NextAlarm & { last: number }) | null {
  if (log.length === 0) return null;
  const last = Math.max(...log);
  const n = nextAlarm(last, s);
  if (snoozeUntil !== null && snoozeUntil > n.at) {
    return { at: snoozeUntil, reason: "snooze", last };
  }
  return { ...n, last };
}

/** "1시간 25분", "24분 10초", "9초" */
export function formatRemaining(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const r = sec % 60;
  if (h > 0) return `${h}시간 ${m}분`;
  if (m > 0) return `${m}분 ${String(r).padStart(2, "0")}초`;
  return `${r}초`;
}

/** "2시간", "45분", "2시간 5분" */
export function formatGap(ms: number): string {
  const min = Math.round(ms / 60_000);
  const h = Math.floor(min / 60);
  const r = min % 60;
  if (h === 0) return `${r}분`;
  return r === 0 ? `${h}시간` : `${h}시간 ${r}분`;
}

/** "오후 4:07" */
export function formatClock(ms: number): string {
  const d = new Date(ms);
  const h = d.getHours();
  const m = String(d.getMinutes()).padStart(2, "0");
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h < 12 ? "오전" : "오후"} ${h12}:${m}`;
}

export function clampInterval(min: number): number {
  return Math.min(MAX_INTERVAL, Math.max(MIN_INTERVAL, min));
}
