import AsyncStorage from "@react-native-async-storage/async-storage";
import { DEFAULT_SETTINGS, Settings, clampInterval } from "./schedule";

// 기록과 설정은 기기 안에만 저장한다(서버·로그인 없음).
export type AppData = {
  settings: Settings;
  log: number[]; // 다녀온 시각(ms), 오름차순
  snoozeUntil: number | null;
};

const KEY = "jeddae-v1";

export const EMPTY_DATA: AppData = { settings: DEFAULT_SETTINGS, log: [], snoozeUntil: null };

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

/** 저장된 값이 깨져 있어도 앱이 멈추지 않도록 필드마다 검사한다. */
export function sanitize(raw: unknown): AppData {
  const r = (raw ?? {}) as Partial<AppData>;
  const s: Partial<Settings> = r.settings ?? {};
  const log = Array.isArray(r.log) ? r.log.filter((x): x is number => Number.isFinite(x)) : [];
  return {
    settings: {
      intervalMin: Number.isFinite(s.intervalMin) ? clampInterval(s.intervalMin as number) : DEFAULT_SETTINGS.intervalMin,
      wake: typeof s.wake === "string" && HHMM.test(s.wake) ? s.wake : DEFAULT_SETTINGS.wake,
      bed: typeof s.bed === "string" && HHMM.test(s.bed) ? s.bed : DEFAULT_SETTINGS.bed,
    },
    log: [...log].sort((a, b) => a - b),
    snoozeUntil: Number.isFinite(r.snoozeUntil) ? (r.snoozeUntil as number) : null,
  };
}

export async function loadData(): Promise<AppData> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? sanitize(JSON.parse(raw)) : EMPTY_DATA;
  } catch {
    return EMPTY_DATA;
  }
}

export async function saveData(data: AppData): Promise<void> {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // 저장에 실패해도 화면은 계속 동작해야 한다.
  }
}
