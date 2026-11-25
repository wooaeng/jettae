import * as Notifications from "expo-notifications";

// 알림은 "다음 한 건"만 예약한다. 기록하거나 설정을 바꿀 때마다 기존 예약을 지우고 다시 건다.

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export type PermissionState = "granted" | "denied" | "undetermined";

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

/** 기존 예약을 모두 지우고, atMs 시각에 알림 하나를 건다. 이미 지난 시각이면 걸지 않는다. */
export async function scheduleNext(atMs: number | null): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (atMs === null || atMs <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: "화장실 갈 시간이에요",
      body: "다녀오셨다면 앱에서 ‘방금 다녀왔어요’를 눌러 주세요.",
      sound: true,
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(atMs),
    },
  });
}

export async function cancelAll(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}
