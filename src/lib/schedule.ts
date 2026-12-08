// 다음 알림 시각 계산. 화면·기기 기능에 의존하지 않는 순수 함수만 둔다.

export type Settings = {
  intervalMin: number; // 알림 간격(분)
  wake: string; // "HH:MM" 기상 시각
  bed: string; // "HH:MM" 취침 시각. 기상보다 이르면 다음 날 취침(밤샘 설정)
};

export type Defaults = { wake: string; bed: string };

export type Alarm = {
  id: string; // 영문·숫자만. 알림 예약 식별자에 그대로 쓴다
  name: string;
  intervalMin: number;
  wake: string | null; // null이면 기본값
  bed: string | null; // null이면 기본값
  log: number[]; // 완료 시각(ms), 오름차순
  snoozeUntil: number | null;
};

export type AlarmPlan = { nextAt: number; morningAt: number };

export type Reason = "normal" | "bed" | "wake" | "snooze";

export type NextAlarm = { at: number; reason: Reason };

export const DEFAULT_SETTINGS: Settings = { intervalMin: 120, wake: "07:00", bed: "22:30" };
export const MIN_INTERVAL = 30;
export const MAX_INTERVAL = 360;
export const INTERVAL_STEP = 15;
export const SNOOZE_MIN = 10;
// iOS 로컬 알림 예약 한도(약 64건) 안에 알림마다 두 건씩 들어가도록 정한 상한.
export const MAX_ALARMS = 20;

/** base와 같은 날(dayOffset만큼 이동)의 hh:mm을 밀리초로 돌려준다. */
export function atTime(base: number, hhmm: string, dayOffset = 0): number {
  const [h, m] = hhmm.split(":").map(Number);
  const d = new Date(base);
  d.setDate(d.getDate() + dayOffset);
  d.setHours(h, m, 0, 0);
  return d.getTime();
}

/** day일(base 기준 dayOffset)에 시작하는 깨어 있는 구간. 취침이 기상보다 이르면 다음 날 끝난다. */
function awakeWindow(base: number, s: Settings, dayOffset: number): { start: number; end: number } {
  const overnight = s.bed <= s.wake;
  return { start: atTime(base, s.wake, dayOffset), end: atTime(base, s.bed, dayOffset + (overnight ? 1 : 0)) };
}

/** 마지막 기록 + 간격을 깨어 있는 구간 안으로 맞춘 다음 알림 시각. */
export function nextAlarm(lastMs: number, s: Settings): NextAlarm {
  // 전날 시작해 오늘 끝나는 밤샘 구간도 후보에 넣는다.
  const w = [-1, 0, 1].map((d) => awakeWindow(lastMs, s, d)).find((x) => x.end > lastMs)!;
  const t = lastMs + s.intervalMin * 60_000;
  if (t < w.start) return { at: w.start, reason: "wake" };
  if (t > w.end) return { at: w.end, reason: "bed" };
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

/** 알림별 값이 있으면 그 기상·취침, 없으면 기본값을 쓴 규칙. */
export function resolveRule(alarm: Alarm, defaults: Defaults): Settings {
  return { intervalMin: alarm.intervalMin, wake: alarm.wake ?? defaults.wake, bed: alarm.bed ?? defaults.bed };
}

/**
 * 다음 알림 이후 처음 오는 기상 시각.
 * 기록이 생기면 예약을 다시 걸기 때문에, 이 시각까지 남아 있다면 그 구간에 기록이 없었다는 뜻이다.
 */
export function morningReminder(nextAt: number, rule: Settings): number {
  const sameDay = atTime(nextAt, rule.wake);
  return sameDay > nextAt ? sameDay : atTime(nextAt, rule.wake, 1);
}

/** 알림 하나의 예약 두 건(다음 알림, 다음 기상 시각 안내). 기록이 없으면 null. */
export function planAlarm(alarm: Alarm, defaults: Defaults): AlarmPlan | null {
  const rule = resolveRule(alarm, defaults);
  const next = effectiveAlarm(alarm.log, rule, alarm.snoozeUntil);
  if (next === null) return null;
  return { nextAt: next.at, morningAt: morningReminder(next.at, rule) };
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

/** 30분~6시간 범위에서 15분 단위로 맞춘다. */
export function snapInterval(min: number): number {
  return clampInterval(Math.round(min / INTERVAL_STEP) * INTERVAL_STEP);
}
