// 저장 값의 모양과 보정. AsyncStorage 없이 테스트할 수 있게 storage.ts에서 떼어 둔 순수 함수만 둔다.
import { DEFAULT_SETTINGS, MAX_ALARMS, snapInterval } from "./schedule.ts";
import type { Alarm, Defaults } from "./schedule.ts";

export type AppData = {
  version: 2;
  defaults: Defaults;
  alarms: Alarm[]; // 만든 순서
};

export const DEFAULT_DEFAULTS: Defaults = { wake: DEFAULT_SETTINGS.wake, bed: DEFAULT_SETTINGS.bed };

export const EMPTY_DATA: AppData = { version: 2, defaults: DEFAULT_DEFAULTS, alarms: [] };

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// 알림 예약 식별자에 그대로 쓰므로 Expo 문서가 피하라는 ':'와 '-'가 들어가지 않게 한다.
const ID = /^[A-Za-z0-9]+$/;

const hhmm = (v: unknown): string | null => (typeof v === "string" && HHMM.test(v) ? v : null);
const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** 영문·숫자만으로 된 알림 id. 새 패키지 없이 시각과 난수로 만든다. */
export function newAlarmId(now = Date.now()): string {
  return now.toString(36) + Math.random().toString(36).slice(2, 6);
}

function sanitizeAlarm(raw: unknown, defaults: Defaults): Alarm | null {
  if (typeof raw !== "object" || raw === null) return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.id !== "string" || !ID.test(r.id)) return null;
  const name = typeof r.name === "string" ? r.name.trim() : "";
  let wake = hhmm(r.wake);
  let bed = hhmm(r.bed);
  // 기상과 취침이 같으면 하루 종일인지 실수인지 알 수 없어 기본값으로 되돌린다.
  if ((wake ?? defaults.wake) === (bed ?? defaults.bed)) {
    wake = null;
    bed = null;
  }
  const log = Array.isArray(r.log) ? r.log.filter(finite) : [];
  return {
    id: r.id,
    name: name === "" ? "알림" : name,
    intervalMin: finite(r.intervalMin) ? snapInterval(r.intervalMin) : DEFAULT_SETTINGS.intervalMin,
    wake,
    bed,
    log: [...log].sort((a, b) => a - b),
    snoozeUntil: finite(r.snoozeUntil) ? r.snoozeUntil : null,
  };
}

/** 저장된 값이 깨져 있어도 앱이 멈추지 않도록 필드마다 검사한다. */
export function sanitize(raw: unknown): AppData {
  const r = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const d = (typeof r.defaults === "object" && r.defaults !== null ? r.defaults : {}) as Record<string, unknown>;
  let defaults: Defaults = { wake: hhmm(d.wake) ?? DEFAULT_DEFAULTS.wake, bed: hhmm(d.bed) ?? DEFAULT_DEFAULTS.bed };
  if (defaults.wake === defaults.bed) defaults = DEFAULT_DEFAULTS;

  const seen = new Set<string>();
  const alarms: Alarm[] = [];
  for (const item of Array.isArray(r.alarms) ? r.alarms : []) {
    const a = sanitizeAlarm(item, defaults);
    if (a === null || seen.has(a.id)) continue;
    seen.add(a.id);
    alarms.push(a);
  }
  return { version: 2, defaults, alarms: alarms.slice(0, MAX_ALARMS) };
}

/** 그 알림에 완료 기록을 남기고 미루기를 지운다. 없는 알림이면 그대로 둔다. */
export function recordDone(data: AppData, alarmId: string, at: number): AppData {
  return {
    ...data,
    alarms: data.alarms.map((a) =>
      a.id === alarmId ? { ...a, log: [...a.log, at].sort((x, y) => x - y), snoozeUntil: null } : a,
    ),
  };
}

/** 그 알림을 untilMs까지 미룬다. 없는 알림이면 그대로 둔다. */
export function snoozeAlarm(data: AppData, alarmId: string, untilMs: number): AppData {
  return { ...data, alarms: data.alarms.map((a) => (a.id === alarmId ? { ...a, snoozeUntil: untilMs } : a)) };
}
