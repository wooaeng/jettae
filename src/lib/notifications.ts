import * as Notifications from "expo-notifications";
import { planAlarm } from "./schedule.ts";
import type { Alarm, Defaults } from "./schedule.ts";
import type { AppData } from "./data.ts";

// 알림마다 식별자가 정해진 예약 두 건(<알림id>next, <알림id>morning)을 건다.
// 식별자를 알림 id에서 바로 만들 수 있어 예약 id를 따로 저장하지 않고,
// 다시 걸 때는 그 알림의 두 건만 취소한다. 전체 취소는 다른 알림의 예약을 지우므로 쓰지 않는다.

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PermissionState = "granted" | "denied" | "undetermined";

export type AlarmNotificationKind = "next" | "morning";

export type AlarmNotificationData = { alarmId: string; kind: AlarmNotificationKind };

export async function getPermission(): Promise<PermissionState> {
  const p = await Notifications.getPermissionsAsync();
  if (p.granted) return "granted";
  return p.canAskAgain ? "undetermined" : "denied";
}

export async function askPermission(): Promise<PermissionState> {
  const p = await Notifications.requestPermissionsAsync();
  if (p.granted) return "granted";
  return p.canAskAgain ? "undetermined" : "denied";
}

const KINDS: AlarmNotificationKind[] = ["next", "morning"];

const requestId = (alarmId: string, kind: AlarmNotificationKind) => `${alarmId}${kind}`;

// 문구는 UI/UX 문구 확정 때 바뀐다.
function content(alarm: Alarm, kind: AlarmNotificationKind): Notifications.NotificationContentInput {
  const data: AlarmNotificationData = { alarmId: alarm.id, kind };
  if (kind === "next") {
    return { title: alarm.name, body: "할 시간이에요. 마쳤다면 ‘완료’를 눌러 주세요.", sound: true, data };
  }
  return { title: alarm.name, body: "지난번 마지막 기록을 남겨 주세요.", sound: true, data };
}

async function scheduleAt(alarm: Alarm, kind: AlarmNotificationKind, atMs: number): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: requestId(alarm.id, kind),
    content: content(alarm, kind),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(atMs) },
  });
}

/** 그 알림의 예약 두 건만 취소한다. */
export async function cancelAlarm(alarmId: string): Promise<void> {
  for (const kind of KINDS) await Notifications.cancelScheduledNotificationAsync(requestId(alarmId, kind));
}

/** 그 알림의 예약 두 건만 취소한 뒤 다시 건다. 기록이 없으면 취소만 한다. */
export async function rescheduleAlarm(alarm: Alarm, defaults: Defaults, now = Date.now()): Promise<void> {
  await cancelAlarm(alarm.id);
  const plan = planAlarm(alarm, defaults);
  if (plan === null) return;
  if (plan.nextAt > now) await scheduleAt(alarm, "next", plan.nextAt);
  // 다음 알림을 이미 놓쳤어도 아침 안내는 남겨 둔다.
  if (plan.morningAt > now) await scheduleAt(alarm, "morning", plan.morningAt);
}

/** 앱을 켤 때 한 번: 지워진 알림의 예약은 그 건만 취소하고, 남은 알림은 하나씩 다시 건다. */
export async function syncAll(data: AppData): Promise<void> {
  const live = new Set(data.alarms.flatMap((a) => KINDS.map((k) => requestId(a.id, k))));
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const req of scheduled) {
    if (!live.has(req.identifier)) await Notifications.cancelScheduledNotificationAsync(req.identifier);
  }
  for (const alarm of data.alarms) await rescheduleAlarm(alarm, data.defaults);
}
