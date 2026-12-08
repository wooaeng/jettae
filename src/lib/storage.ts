import AsyncStorage from "@react-native-async-storage/async-storage";
import { EMPTY_DATA, sanitize } from "./data.ts";
import type { AppData } from "./data.ts";

// 기록과 설정은 기기 안에만 저장한다(서버·로그인 없음).
// 출시 전이라 v1(jeddae-v1) 값은 옮기지 않는다.
const KEY = "jeddae-v2";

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

let queue: Promise<unknown> = Promise.resolve();

/**
 * 읽기→수정→저장을 한 줄로 세워 처리한다.
 * 화면과 알림 응답 처리가 동시에 저장하면 한쪽 기록이 사라질 수 있어서다.
 */
export function updateData(fn: (data: AppData) => AppData): Promise<AppData> {
  const run = queue.then(async () => {
    const next = sanitize(fn(await loadData()));
    await saveData(next);
    return next;
  });
  queue = run.catch(() => undefined);
  return run;
}
