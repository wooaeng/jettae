import { requireNativeModule } from "expo-modules-core";

export type AuthorizationStatus = "authorized" | "denied" | "notDetermined";

export type AlarmRule = { intervalMin: number; wake: string; bed: string };

export type ScheduleOptions = {
  key: string; // 제때 알림 id. 같은 key의 기존 알람은 취소하고 교체한다
  epochSeconds: number;
  title: string;
  rule: AlarmRule;
};

/** 알람 화면에서 누른 버튼 기록. done = 완료, stop = 멈추기. at은 누른 시각(ms) */
export type PendingEvent = { key: string; kind: "done" | "stop"; at: number };

type NativeModule = {
  configure(group: string): boolean;
  getAuthorizationStatus(): AuthorizationStatus;
  requestAuthorization(): Promise<AuthorizationStatus>;
  scheduleAlarm(o: {
    key: string;
    epochSeconds: number;
    title: string;
    intervalMin: number;
    wake: string;
    bed: string;
  }): Promise<boolean>;
  cancelAlarm(key: string): Promise<boolean>;
  getAllKeys(): string[];
  takePendingEvents(): PendingEvent[];
  getLastError(): string | null;
};

const native = requireNativeModule<NativeModule>("JettaeAlarm");

export const ALARM_APP_GROUP = "group.com.wooaeng.jettae";

export function configure(group: string = ALARM_APP_GROUP): boolean {
  return native.configure(group);
}

/** 권한 창 없이 지금 권한 상태만 읽는다. */
export function getAuthorizationStatus(): AuthorizationStatus {
  return native.getAuthorizationStatus();
}

export function requestAuthorization(): Promise<AuthorizationStatus> {
  return native.requestAuthorization();
}

export function scheduleAlarm(o: ScheduleOptions): Promise<boolean> {
  return native.scheduleAlarm({
    key: o.key,
    epochSeconds: o.epochSeconds,
    title: o.title,
    intervalMin: o.rule.intervalMin,
    wake: o.rule.wake,
    bed: o.rule.bed,
  });
}

export function cancelAlarm(key: string): Promise<boolean> {
  return native.cancelAlarm(key);
}

export function getAllKeys(): string[] {
  return native.getAllKeys();
}

/** 앱이 읽지 못한 버튼 기록을 돌려주고 비운다. */
export function takePendingEvents(): PendingEvent[] {
  return native.takePendingEvents();
}

/** [완료] intent 안에서 다음 알람 예약이 실패했으면 그 오류 문구. */
export function getLastError(): string | null {
  return native.getLastError();
}
