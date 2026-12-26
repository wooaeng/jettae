import * as Notifications from "expo-notifications";
import { formatClock, formatDayClock, planAlarm, resolveRule, SNOOZE_MIN } from "./schedule.ts";
import type { Alarm, Defaults } from "./schedule.ts";
import { recordDone, snoozeAlarm } from "./data.ts";
import type { AppData } from "./data.ts";
import { loadData, loadHandledResponse, saveHandledResponse, updateData } from "./storage.ts";

// "다음 알림"은 알람(AlarmKit)으로 건다. 알람 key는 알림 id 그대로라 예약 id를 따로 저장하지 않는다.
// "아침 안내"는 아직 로컬 알림 한 건(<알림id>morning)이고, 알람으로 옮기는 일은 #83에서 한다.
// 옛 버전이 걸어 둔 <알림id>next 로컬 알림은 다시 걸 때 함께 지운다.
// 다시 걸 때는 그 알림의 것만 취소한다. 전체 취소는 다른 알림의 예약을 지우므로 쓰지 않는다.

// 앱을 연 채로 아침 안내가 와도 배너로 보여 준다.
Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export type PermissionState = "granted" | "denied" | "undetermined";

export type AlarmNotificationKind = "next" | "morning";

export type AlarmNotificationData = { alarmId: string; kind: AlarmNotificationKind };

// 알람 권한이 핵심이다. 아침 안내용 알림 권한은 함께 묻지만, 상태는 알람 권한으로만 정한다.
type AlarmModule = typeof import("../../modules/jettae-alarm");
export type AlarmEvent = import("../../modules/jettae-alarm").PendingEvent;

// 네이티브 모듈이 없는 옛 개발 빌드에서도 앱이 켜지도록 쓸 때 불러온다.
async function loadKit(): Promise<AlarmModule | null> {
  try {
    const kit = await import("../../modules/jettae-alarm");
    return kit.configure() ? kit : null;
  } catch {
    return null;
  }
}

export async function getPermission(): Promise<PermissionState> {
  const kit = await loadKit();
  if (kit === null) return "undetermined";
  const status = await kit.getAuthorizationStatus();
  if (status === "authorized") return "granted";
  return status === "denied" ? "denied" : "undetermined";
}

export async function askPermission(): Promise<PermissionState> {
  await Notifications.requestPermissionsAsync().catch(() => undefined);
  const kit = await loadKit();
  if (kit === null) return "undetermined";
  return (await kit.requestAuthorization()) === "authorized" ? "granted" : "denied";
}

const KINDS: AlarmNotificationKind[] = ["next", "morning"];

const CATEGORY = "alarm";
// 아침 안내의 주 동작 "기록 남기기"는 시각을 골라야 해서 앱을 연다.
const MORNING_CATEGORY = "morning";
const ACTION_DONE = "done";
const ACTION_SNOOZE = "snooze";
const ACTION_RECORD = "record";

/** 알림 버튼 등록. 앱을 켤 때 예약보다 먼저 한 번 한다. */
export async function registerCategories(): Promise<void> {
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ACTION_DONE, buttonTitle: "완료", options: { opensAppToForeground: false } },
    { identifier: ACTION_SNOOZE, buttonTitle: "10분 뒤 다시", options: { opensAppToForeground: false } },
  ]);
  await Notifications.setNotificationCategoryAsync(MORNING_CATEGORY, [
    { identifier: ACTION_RECORD, buttonTitle: "기록 남기기", options: { opensAppToForeground: true } },
    { identifier: ACTION_DONE, buttonTitle: "지금 완료", options: { opensAppToForeground: false } },
  ]);
}

const requestId = (alarmId: string, kind: AlarmNotificationKind) => `${alarmId}${kind}`;

function morningContent(
  alarm: Alarm,
  plan: { nextAt: number; morningAt: number },
): Notifications.NotificationContentInput {
  const data: AlarmNotificationData = { alarmId: alarm.id, kind: "morning" };
  return {
    title: alarm.name,
    body: `${formatDayClock(plan.nextAt, plan.morningAt)} 알림 뒤로 기록이 없어요. 마지막으로 한 시각을 남겨 주세요.`,
    sound: true,
    data,
    categoryIdentifier: MORNING_CATEGORY,
  };
}

async function scheduleMorning(alarm: Alarm, plan: { nextAt: number; morningAt: number }): Promise<void> {
  await Notifications.scheduleNotificationAsync({
    identifier: requestId(alarm.id, "morning"),
    content: morningContent(alarm, plan),
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(plan.morningAt) },
  });
}

/** 그 알림의 알람을 at(ms)에 울리도록 건다. 같은 알림의 기존 알람은 교체된다. 간격을 따로 주면 그 간격으로 이어 간다(시험용). */
async function scheduleNext(alarm: Alarm, defaults: Defaults, at: number, intervalOverrideMin?: number): Promise<void> {
  const kit = await loadKit();
  if (kit === null) throw new Error("알람 모듈을 열지 못했어요");
  if ((await kit.requestAuthorization()) !== "authorized") throw new Error("알람 권한이 없어요");
  const rule = resolveRule(alarm, defaults);
  const ok = await kit.scheduleAlarm({
    key: alarm.id,
    epochSeconds: at / 1000,
    title: alarm.name,
    rule: { intervalMin: intervalOverrideMin ?? rule.intervalMin, wake: rule.wake, bed: rule.bed },
  });
  if (!ok) throw new Error(`알람을 예약하지 못했어요 ${kit.getLastError() ?? ""}`.trim());
}

/** 설정의 "알림 미리 듣기": 실제 알림과 같은 모양을 몇 초 뒤 한 번 보여 준다. 알림 id가 없어 기록에는 남지 않는다. 예약했으면 true. */
export async function previewNotification(): Promise<boolean> {
  try {
    await Notifications.scheduleNotificationAsync({
      identifier: "preview",
      content: { title: "물 마시기", body: `마지막 기록은 ${formatClock(Date.now())}이에요.`, sound: true, categoryIdentifier: CATEGORY },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 3 },
    });
    return true;
  } catch (e) {
    console.warn("미리 듣기 예약 실패", e);
    return false;
  }
}

/** 그 알림의 알람과 아침 안내만 취소한다. 옛 버전의 "다음 알림" 로컬 알림도 함께 지운다. */
export async function cancelAlarm(alarmId: string): Promise<void> {
  const kit = await loadKit();
  if (kit !== null) await kit.cancelAlarm(alarmId);
  for (const kind of KINDS) await Notifications.cancelScheduledNotificationAsync(requestId(alarmId, kind));
}

/**
 * 그 알림의 예약만 취소한 뒤 다시 건다. 기록이 없으면 취소만 한다.
 * 권한이 없으면 예약이 거절되는데, 기록·저장·화면 이동은 그와 상관없이 끝까지 가야 해서 오류를 밖으로 던지지 않는다.
 */
export async function rescheduleAlarm(alarm: Alarm, defaults: Defaults, now = Date.now()): Promise<void> {
  try {
    await cancelAlarm(alarm.id);
    const plan = planAlarm(alarm, defaults);
    if (plan === null) return;
    if (plan.nextAt > now) await scheduleNext(alarm, defaults, plan.nextAt);
    // 다음 알림을 이미 놓쳤어도 아침 안내는 남겨 둔다.
    if (plan.morningAt > now) await scheduleMorning(alarm, plan);
  } catch (e) {
    console.warn(`알림 예약 실패(${alarm.id})`, e);
  }
}

/** 앱을 켤 때 한 번: 지워진 알림의 예약은 그 건만 취소하고, 남은 알림은 하나씩 다시 건다. */
export async function syncAll(data: AppData): Promise<void> {
  const liveIds = new Set(data.alarms.map((a) => a.id));
  const live = new Set(data.alarms.flatMap((a) => KINDS.map((k) => requestId(a.id, k))));
  live.add("preview");
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const req of scheduled) {
    if (!live.has(req.identifier)) await Notifications.cancelScheduledNotificationAsync(req.identifier);
  }
  const kit = await loadKit();
  if (kit !== null) {
    for (const key of kit.getAllKeys()) if (!liveIds.has(key)) await kit.cancelAlarm(key);
  }
  for (const alarm of data.alarms) await rescheduleAlarm(alarm, data.defaults);
}

/** 알람 화면에서 눌린 [완료]·[멈추기] 기록을 읽고 비운다. 모듈이 없는 빌드면 빈 목록. */
export async function takeAlarmEvents(): Promise<AlarmEvent[]> {
  const kit = await loadKit();
  return kit === null ? [] : kit.takePendingEvents();
}

/** [완료] 처리 안에서 다음 알람 예약이 실패했으면 그 오류 문구. */
export async function lastAlarmError(): Promise<string | null> {
  const kit = await loadKit();
  return kit === null ? null : kit.getLastError();
}

function readData(response: Notifications.NotificationResponse): AlarmNotificationData | null {
  const d = response.notification.request.content.data as Record<string, unknown> | null | undefined;
  if (!d || typeof d.alarmId !== "string") return null;
  return { alarmId: d.alarmId, kind: d.kind === "morning" ? "morning" : "next" };
}

/** 알림을 눌러 앱이 열렸을 때 보여 줄 곳. pastSheet면 상세에서 "어젯밤 마지막 시각" 시트를 바로 띄운다. */
export type OpenRequest = { alarmId: string; pastSheet: boolean };

/**
 * 알림 응답 하나를 처리한다. "완료"는 at 시각으로 기록, "10분 뒤 다시"는 at + 10분까지 미룬다.
 * 알림을 눌러 연 경우에는 기록하지 않고, 열어야 할 곳을 돌려준다.
 */
export async function handleResponse(
  response: Notifications.NotificationResponse,
  at: number,
): Promise<OpenRequest | null> {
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
  if (response.actionIdentifier === ACTION_RECORD) return { alarmId: info.alarmId, pastSheet: true };
  if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
    return { alarmId: info.alarmId, pastSheet: info.kind === "morning" };
  }
  return null;
}

/**
 * 앱 시작 때 한 번: 버튼 등록 → 예약 맞추기 → 앱이 꺼져 있을 때 받은 응답 처리.
 * 나중에 처리되는 응답은 누른 시각을 알 수 없어 알림이 전달된 시각으로 기록한다.
 * 열어야 할 알림 id가 있으면 돌려준다.
 */
export async function initNotifications(): Promise<OpenRequest | null> {
  await registerCategories();
  await syncAll(await loadData());
  const last = Notifications.getLastNotificationResponse();
  return last === null ? null : handleResponse(last, last.notification.date);
}

/** 앱이 살아 있을 때 받은 응답을 처리한다. 알림을 눌러 연 경우 onOpen에 열 곳을 넘긴다. */
export function subscribeResponses(onOpen: (req: OpenRequest) => void, onChange: () => void): { remove: () => void } {
  return Notifications.addNotificationResponseReceivedListener((response) => {
    void handleResponse(response, Date.now()).then((req) => {
      onChange();
      if (req !== null) onOpen(req);
    });
  });
}

/**
 * 개발용: 그 알림의 알람을 seconds초 뒤로 바꿔 건다. 실제 아이폰 테스트 때 간격(최소 30분)을 기다리지 않으려고 둔다.
 * [완료]를 누른 뒤 이어지는 알람도 빨리 보도록 간격을 짧게(기본 3분) 건다.
 */
export async function scheduleTestRing(alarm: Alarm, defaults: Defaults, seconds: number, intervalMin = 3): Promise<void> {
  await scheduleNext(alarm, defaults, Date.now() + seconds * 1000, intervalMin);
}
