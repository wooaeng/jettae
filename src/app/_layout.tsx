import { useEffect, useRef, useState } from "react";
import { Alert, AppState } from "react-native";
import { DarkTheme, Redirect, Stack, ThemeProvider, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppDataProvider, useAppData } from "../state/AppDataProvider.tsx";
import { loadOnboarded } from "../lib/storage.ts";
import { initNotifications, subscribeResponses, subscribeRings } from "../lib/notifications.ts";
import type { OpenRequest } from "../lib/notifications.ts";
import { lastAlarmError, scheduleAlarmAt, syncAlarm, takeAlarmEvents } from "../lib/alarmSpike.ts";
import { recordDone } from "../lib/data.ts";
import { SNOOZE_MIN } from "../lib/schedule.ts";
import { ToastBar } from "../components/ToastBar.tsx";
import { colors } from "../ui/theme.ts";

function NotificationBridge() {
  const router = useRouter();
  const { ready, data, reload, done, snooze } = useAppData();
  // 앱 상태 이벤트 안에서 쓰므로 최신 값을 ref로 들고 있는다.
  const latest = useRef({ data, done, snooze });
  latest.current = { data, done, snooze };

  useEffect(() => {
    const open = (req: OpenRequest) => {
      router.push({ pathname: "/alarm/[id]", params: { id: req.alarmId } });
      if (req.pastSheet) router.push({ pathname: "/time", params: { id: req.alarmId, mode: "night" } });
    };
    void initNotifications().then(async (req) => {
      await reload();
      if (req !== null) open(req);
    });
    const responses = subscribeResponses(open, () => void reload());
    const rings = subscribeRings((alarmId, kind) => {
      if (kind === "next") router.push({ pathname: "/ring", params: { id: alarmId } });
      else void reload();
    });
    return () => {
      responses.remove();
      rings.remove();
    };
  }, [router, reload]);

  // 저장 값을 다 읽은 뒤에 읽어야 켜지자마자 온 기록을 놓치지 않는다.
  useEffect(() => {
    if (!ready) return;
    // 알람 화면에서 눌린 버튼을 읽는다. 앱이 켜질 때와 앞으로 돌아올 때마다. (시험용)
    const readAlarmEvents = async () => {
      if (!__DEV__) return;
      const events = await takeAlarmEvents();
      for (const e of events) {
        const { data: d, done: finish, snooze: later } = latest.current;
        const alarm = d.alarms.find((a) => a.id === e.key);
        if (!alarm) continue;
        if (e.kind === "done") {
          await finish(alarm.id, e.at);
          const after = recordDone(d, alarm.id, e.at).alarms.find((a) => a.id === alarm.id);
          if (after) await syncAlarm(after, d.defaults).catch(() => undefined);
        } else {
          Alert.alert("완료로 기록할까요?", alarm.name, [
            {
              text: "완료",
              onPress: () => {
                void finish(alarm.id, e.at);
                const after = recordDone(d, alarm.id, e.at).alarms.find((a) => a.id === alarm.id);
                if (after) void syncAlarm(after, d.defaults).catch(() => undefined);
              },
            },
            {
              text: "10분 뒤 다시",
              onPress: () => {
                void later(alarm.id);
                void scheduleAlarmAt(alarm, d.defaults, Date.now() + SNOOZE_MIN * 60_000).catch(() => undefined);
              },
            },
            { text: "닫기", style: "cancel" },
          ]);
        }
      }
      const err = await lastAlarmError();
      if (err !== null) Alert.alert("알람 완료 처리 오류", err);
    };
    void readAlarmEvents();
    const appState = AppState.addEventListener("change", (s) => {
      if (s === "active") void readAlarmEvents();
    });
    return () => appState.remove();
  }, [ready]);

  return null;
}

// 처음 실행이면 튜토리얼로 보낸다. 탭 화면 안의 Redirect는 루트 Stack으로 넘어가지 못해 빈 화면이 됐다.
// 튜토리얼을 마치고 "/"로 돌아오면 저장 값을 다시 읽어, 읽기가 끝나기 전에는 이동하지 않는다.
function OnboardingGate() {
  const pathname = usePathname();
  const [loaded, setLoaded] = useState<{ path: string; onboarded: boolean } | null>(null);

  useEffect(() => {
    let alive = true;
    void loadOnboarded().then((onboarded) => {
      if (alive) setLoaded({ path: pathname, onboarded });
    });
    return () => {
      alive = false;
    };
  }, [pathname]);

  if (pathname !== "/" || loaded === null || loaded.path !== pathname || loaded.onboarded) return null;
  return <Redirect href="/welcome" />;
}

// 헤더·탭 바 등 기본 화면 요소도 검은 바탕에 맞춘다.
const theme = {
  ...DarkTheme,
  colors: { ...DarkTheme.colors, background: colors.bg, card: colors.bg, text: colors.text, primary: colors.text },
};

export default function RootLayout() {
  return (
    <ThemeProvider value={theme}>
      <AppDataProvider>
        <StatusBar style="light" />
        <NotificationBridge />
        <OnboardingGate />
        <Stack screenOptions={{ contentStyle: { backgroundColor: colors.bg }, headerShadowVisible: false }}>
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="alarm/[id]" options={{ title: "", headerBackTitle: "알림" }} />
          <Stack.Screen name="welcome" options={{ headerShown: false, gestureEnabled: false, animation: "fade" }} />
          <Stack.Screen
            name="edit"
            options={{ presentation: "formSheet", headerShown: false, sheetAllowedDetents: [0.9], sheetGrabberVisible: true }}
          />
          <Stack.Screen
            name="time"
            options={{ presentation: "formSheet", headerShown: false, sheetAllowedDetents: "fitToContents", sheetGrabberVisible: true }}
          />
          <Stack.Screen
            name="ring"
            options={{ presentation: "formSheet", headerShown: false, sheetAllowedDetents: "fitToContents", sheetGrabberVisible: true }}
          />
        </Stack>
        <ToastBar />
      </AppDataProvider>
    </ThemeProvider>
  );
}
