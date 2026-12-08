import * as Notifications from "expo-notifications";
import { planAlarm, SNOOZE_MIN } from "./schedule.ts";
import type { Alarm, Defaults } from "./schedule.ts";
import { recordDone, snoozeAlarm } from "./data.ts";
import type { AppData } from "./data.ts";
import { loadData, loadHandledResponse, saveHandledResponse, updateData } from "./storage.ts";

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

// 다음 알림에만 버튼을 단다. 아침 안내의 주 동작은 "다른 시각으로 기록"이라 앱을 열어야 한다.
const CATEGORY = "alarm";
const ACTION_DONE = "done";
const ACTION_SNOOZE = "snooze";

/** 알림 버튼 등록. 앱을 켤 때 예약보다 먼저 한 번 한다. */
export async function registerCategories(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ACTION_DONE, buttonTitle: "완료", options: { opensAppToForeground: false } },
    { identifier: ACTION_SNOOZE, buttonTitle: "10분 뒤 다시", options: { opensAppToForeground: false } },
  ]);
}

const requestId = (alarmId: string, kind: AlarmNotificationKind) => `${alarmId}${kind}`;

// 문구는 UI/UX 문구 확정 때 바뀐다.
function content(alarm: Alarm, kind: AlarmNotificationKind): Notifications.NotificationContentInput {
  const data: AlarmNotificationData = { alarmId: alarm.id, kind };
  if (kind === "next") {
    return {
      title: alarm.name,
      body: "할 시간이에요. 마쳤다면 ‘완료’를 눌러 주세요.",
      sound: true,
      data,
      categoryIdentifier: CATEGORY,
    };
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

function readData(response: Notifications.NotificationResponse): AlarmNotificationData | null {
  const d = response.notification.request.content.data as Record<string, unknown> | null | undefined;
  if (!d || typeof d.alarmId !== "string") return null;
  return { alarmId: d.alarmId, kind: d.kind === "morning" ? "morning" : "next" };
}

/**
 * 알림 응답 하나를 처리한다. "완료"는 at 시각으로 기록, "10분 뒤 다시"는 at + 10분까지 미룬다.
 * 알림을 눌러 연 경우에는 기록하지 않고, 열어야 할 알림 id를 돌려준다.
 */
export async function handleResponse(response: Notifications.NotificationResponse, at: number): Promise<string | null> {
  const info = readData(response);
  if (info === null) return null;
  const key = `${response.notification.request.identifier}@${response.notification.date}@${response.actionIdentifier}`;
  if ((await loadHandledResponse()) === key) return null;
  await saveHandledResponse(key);

  if (response.actionIdentifier === ACTION_DONE || response.actionIdentifier === ACTION_SNOOZE) {
    const data = await updateData((d) =>
      response.actionIdentifier === ACTION_DONE
        ? recordDone(d, info.alarmId, at)
        : snoozeAlarm(d, info.alarmId, at + SNOOZE_MIN * 60_000),
    );
    const alarm = data.alarms.find((a) => a.id === info.alarmId);
    if (alarm) await rescheduleAlarm(alarm, data.defaults);
    return null;
  }
  return response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER ? info.alarmId : null;
}

/**
 * 앱 시작 때 한 번: 버튼 등록 → 예약 맞추기 → 앱이 꺼져 있을 때 받은 응답 처리.
 * 나중에 처리되는 응답은 누른 시각을 알 수 없어 알림이 전달된 시각으로 기록한다.
 * 열어야 할 알림 id가 있으면 돌려준다.
 */
export async function initNotifications(): Promise<string | null> {
  await registerCategories();
  await syncAll(await loadData());
  const last = Notifications.getLastNotificationResponse();
  return last === null ? null : handleResponse(last, last.notification.date);
}

/** 앱이 살아 있을 때 받은 응답을 처리한다. 알림을 눌러 연 경우 onOpen에 알림 id를 넘긴다. */
export function subscribeResponses(onOpen: (alarmId: string) => void): { remove: () => void } {
  return Notifications.addNotificationResponseReceivedListener((response) => {
    void handleResponse(response, Date.now()).then((id) => {
      if (id !== null) onOpen(id);
    });
  });
}
