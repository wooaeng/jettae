// 알람(AlarmKit) 시험용. 실제 알림 예약은 이 파일을 거치지 않는다. 시험이 끝나면 지우거나 notifications.ts로 합친다.
// 모듈을 함수 안에서 불러서, 네이티브 모듈이 없는 옛 개발 빌드에서도 앱이 켜지게 한다.
export const ALARM_APP_GROUP = "group.com.wooaeng.jettae";

type AlarmKitModule = typeof import("expo-alarm-kit");

async function ready(): Promise<AlarmKitModule> {
  const kit = await import("expo-alarm-kit");
  if (!kit.configure(ALARM_APP_GROUP)) throw new Error("앱 그룹을 열지 못했어요");
  if ((await kit.requestAuthorization()) !== "authorized") throw new Error("알람 권한이 없어요");
  return kit;
}

/** 몇 초 뒤에 알람으로 한 번 울린다. 정지 = 완료(앱이 열림), 보조 버튼 = 10분 뒤 다시. */
export async function scheduleTestAlarm(title: string, seconds: number): Promise<void> {
  const kit = await ready();
  const id = kit.generateUUID();
  const ok = await kit.scheduleAlarm({
    id,
    epochSeconds: Date.now() / 1000 + seconds,
    title,
    stopButtonLabel: "완료",
    launchAppOnDismiss: true,
    dismissPayload: "done",
    doSnoozeIntent: true,
    snoozeButtonLabel: "10분 뒤 다시",
    snoozeDuration: 600,
    launchAppOnSnooze: false,
    snoozePayload: "snooze",
  });
  if (!ok) throw new Error("알람을 예약하지 못했어요");
}

/** 알람 버튼으로 앱이 켜졌으면 어떤 버튼이었는지 돌려준다. 없으면 null. */
export async function readAlarmLaunch(): Promise<{ alarmId: string; payload: string | null } | null> {
  try {
    const kit = await import("expo-alarm-kit");
    if (!kit.configure(ALARM_APP_GROUP)) return null;
    return kit.getLaunchPayload();
  } catch {
    return null;
  }
}
