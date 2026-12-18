import AsyncStorage from "@react-native-async-storage/async-storage";
import { EMPTY_DATA, sanitize } from "./data.ts";
import type { AppData } from "./data.ts";

// 기록과 설정은 기기 안에만 저장한다(서버·로그인 없음).
// 출시 전이라 이전 키(jeddae-v1, jeddae-v2 등) 값은 옮기지 않는다.
const KEY = "jettae-v2";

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

const HANDLED_KEY = "jettae-handled-response";

/** 마지막으로 처리한 알림 응답. 리스너와 앱 시작 때 처리가 같은 응답을 두 번 기록하지 않게 한다. */
export async function loadHandledResponse(): Promise<string | null> {
  try {
    return await AsyncStorage.getItem(HANDLED_KEY);
  } catch {
    return null;
  }
}

export async function saveHandledResponse(key: string): Promise<void> {
  try {
    await AsyncStorage.setItem(HANDLED_KEY, key);
  } catch {
    // 저장에 실패하면 드물게 같은 응답이 두 번 처리될 수 있지만 앱은 계속 동작해야 한다.
  }
}

const ONBOARDED_KEY = "jettae-onboarded";

/** 첫 실행 튜토리얼을 마쳤는지. 읽지 못하면 이미 본 것으로 쳐서 매번 튜토리얼이 뜨지 않게 한다. */
export async function loadOnboarded(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDED_KEY)) !== null;
  } catch {
    return true;
  }
}

export async function saveOnboarded(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDED_KEY, "1");
  } catch {
    // 저장에 실패하면 다음 실행 때 튜토리얼이 한 번 더 나올 뿐이다.
  }
}
