// 알람(AlarmKit) 시험용. 실제 알림 예약은 이 파일을 거치지 않는다. 시험이 끝나면 지우거나 notifications.ts로 합친다.
// 모듈을 함수 안에서 불러서, 네이티브 모듈이 없는 옛 개발 빌드에서도 앱이 켜지게 한다.
import { planAlarm, resolveRule } from "./schedule.ts";
import type { Alarm, Defaults } from "./schedule.ts";

type AlarmModule = typeof import("../../modules/jettae-alarm");
export type AlarmEvent = import("../../modules/jettae-alarm").PendingEvent;

async function ready(): Promise<AlarmModule> {
  const kit = await import("../../modules/jettae-alarm");
  if (!kit.configure()) throw new Error("앱 그룹을 열지 못했어요");
  if ((await kit.requestAuthorization()) !== "authorized") throw new Error("알람 권한이 없어요");
  return kit;
}

/** 이 알림의 알람을 at(ms)에 울리도록 건다. 같은 알림의 기존 알람은 교체된다. */
export async function scheduleAlarmAt(alarm: Alarm, defaults: Defaults, at: number, intervalOverrideMin?: number): Promise<void> {
  const kit = await ready();
  const rule = resolveRule(alarm, defaults);
  const intervalMin = intervalOverrideMin ?? rule.intervalMin;
  const { wake, bed } = rule;
  const ok = await kit.scheduleAlarm({
    key: alarm.id,
    epochSeconds: at / 1000,
    title: alarm.name,
    rule: { intervalMin, wake, bed },
  });
  if (!ok) throw new Error(`알람을 예약하지 못했어요 ${kit.getLastError() ?? ""}`.trim());
}

/** 몇 초 뒤에 알람으로 한 번 울린다. 알람 화면: 완료(앱이 꺼져 있어도 기록+다음 알람) / 멈추기(앱이 열려 물어봄). */
// 앱의 최소 간격은 30분이라 기다리기 길다. 시험 알람만 짧은 간격(기본 3분)으로 걸어 [완료] 뒤 다음 알람을 빨리 확인한다.
export function scheduleTestAlarm(alarm: Alarm, defaults: Defaults, seconds: number, intervalMin = 3): Promise<void> {
  return scheduleAlarmAt(alarm, defaults, Date.now() + seconds * 1000, intervalMin);
}

/** 기록이 바뀐 뒤 schedule.ts 기준 다음 시각으로 알람을 맞춘다. Swift가 임시로 잡은 알람은 교체된다. */
export async function syncAlarm(alarm: Alarm, defaults: Defaults): Promise<void> {
  const plan = planAlarm(alarm, defaults);
  if (plan === null) return;
  await scheduleAlarmAt(alarm, defaults, plan.nextAt);
}

/** 알람 화면에서 눌린 버튼 기록을 읽고 비운다. 모듈이 없는 빌드면 빈 목록. */
export async function takeAlarmEvents(): Promise<AlarmEvent[]> {
  try {
    const kit = await import("../../modules/jettae-alarm");
    if (!kit.configure()) return [];
    return kit.takePendingEvents();
  } catch {
    return [];
  }
}

/** [완료] intent 안에서 다음 알람 예약이 실패했으면 그 오류. 시험용. */
export async function lastAlarmError(): Promise<string | null> {
  try {
    const kit = await import("../../modules/jettae-alarm");
    return kit.getLastError();
  } catch {
    return null;
  }
}
