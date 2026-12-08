import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { AppState } from "react-native";
import {
  addAlarm,
  deleteAlarm,
  deleteRecord,
  EMPTY_DATA,
  newAlarmId,
  recordDone,
  setDefaults,
  setFirstAt,
  snoozeAlarm,
  undoDone,
  updateAlarm,
} from "../lib/data.ts";
import type { AlarmFields, AppData } from "../lib/data.ts";
import { loadData, updateData } from "../lib/storage.ts";
import { askPermission, cancelAlarm, getPermission, rescheduleAlarm } from "../lib/notifications.ts";
import type { PermissionState } from "../lib/notifications.ts";
import { SNOOZE_MIN } from "../lib/schedule.ts";
import type { Alarm, Defaults } from "../lib/schedule.ts";

export type Toast = { key: number; alarmId: string; name: string; at: number; before: Alarm };

type AppDataValue = {
  ready: boolean;
  data: AppData;
  permission: PermissionState;
  toast: Toast | null;
  reload: () => Promise<void>;
  refreshPermission: () => Promise<void>;
  requestPermission: () => Promise<PermissionState>;
  create: (fields: AlarmFields) => Promise<string | null>;
  edit: (alarmId: string, fields: AlarmFields) => Promise<void>;
  remove: (alarmId: string) => Promise<void>;
  done: (alarmId: string, at?: number) => Promise<void>;
  undo: (toast: Toast) => Promise<void>;
  snooze: (alarmId: string) => Promise<void>;
  removeRecord: (alarmId: string, at: number) => Promise<void>;
  chooseFirstAt: (alarmId: string, at: number | null) => Promise<void>;
  changeDefaults: (defaults: Defaults) => Promise<void>;
  dismissToast: () => void;
};

const Ctx = createContext<AppDataValue | null>(null);

const TOAST_MS = 5000;

export function AppDataProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [data, setData] = useState<AppData>(EMPTY_DATA);
  const [permission, setPermission] = useState<PermissionState>("undetermined");
  const [toast, setToast] = useState<Toast | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const reload = useCallback(async () => setData(await loadData()), []);
  const refreshPermission = useCallback(async () => setPermission(await getPermission()), []);

  useEffect(() => {
    void Promise.all([reload(), refreshPermission()]).then(() => setReady(true));
    // 알림 버튼으로 앱 밖에서 기록했거나 iOS 설정에서 권한을 바꿨을 수 있어 돌아올 때마다 다시 읽는다.
    const sub = AppState.addEventListener("change", (s) => {
      if (s === "active") void Promise.all([reload(), refreshPermission()]);
    });
    return () => sub.remove();
  }, [reload, refreshPermission]);

  /** 저장한 뒤 바뀐 알림의 예약만 다시 건다. */
  const apply = useCallback(async (fn: (d: AppData) => AppData, touched: string[]) => {
    const next = await updateData(fn);
    setData(next);
    for (const id of touched) {
      const a = next.alarms.find((x) => x.id === id);
      if (a) await rescheduleAlarm(a, next.defaults);
    }
    return next;
  }, []);

  const showToast = useCallback((t: Omit<Toast, "key">) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast({ ...t, key: Date.now() });
    toastTimer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(null);
  }, []);

  const requestPermission = useCallback(async () => {
    const p = await askPermission();
    setPermission(p);
    return p;
  }, []);

  const value = useMemo<AppDataValue>(
    () => ({
      ready,
      data,
      permission,
      toast,
      reload,
      refreshPermission,
      requestPermission,
      dismissToast,
      create: async (fields) => {
        const id = newAlarmId();
        const alarm: Alarm = { id, ...fields, log: [], snoozeUntil: null, firstAt: null };
        const next = await apply((d) => addAlarm(d, alarm), []);
        return next.alarms.some((a) => a.id === id) ? id : null;
      },
      edit: async (alarmId, fields) => {
        await apply((d) => updateAlarm(d, alarmId, fields), [alarmId]);
      },
      remove: async (alarmId) => {
        await cancelAlarm(alarmId);
        await apply((d) => deleteAlarm(d, alarmId), []);
      },
      done: async (alarmId, at = Date.now()) => {
        const before = data.alarms.find((a) => a.id === alarmId);
        if (!before) return;
        await apply((d) => recordDone(d, alarmId, at), [alarmId]);
        showToast({ alarmId, name: before.name, at, before });
      },
      undo: async (t) => {
        dismissToast();
        await apply((d) => undoDone(d, t.alarmId, t.at, t.before), [t.alarmId]);
      },
      snooze: async (alarmId) => {
        await apply((d) => snoozeAlarm(d, alarmId, Date.now() + SNOOZE_MIN * 60_000), [alarmId]);
      },
      removeRecord: async (alarmId, at) => {
        await apply((d) => deleteRecord(d, alarmId, at), [alarmId]);
      },
      chooseFirstAt: async (alarmId, at) => {
        await apply((d) => setFirstAt(d, alarmId, at), [alarmId]);
      },
      changeDefaults: async (defaults) => {
        // 기본 시각을 쓰는 알림만 다시 건다.
        const touched = data.alarms.filter((a) => a.wake === null || a.bed === null).map((a) => a.id);
        await apply((d) => setDefaults(d, defaults), touched);
      },
    }),
    [ready, data, permission, toast, reload, refreshPermission, requestPermission, dismissToast, apply, showToast],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppData(): AppDataValue {
  const v = useContext(Ctx);
  if (v === null) throw new Error("AppDataProvider 밖에서 useAppData를 썼어요.");
  return v;
}
