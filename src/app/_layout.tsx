import { useEffect, useState } from "react";
import { Alert } from "react-native";
import { DarkTheme, Redirect, Stack, ThemeProvider, usePathname, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppDataProvider, useAppData } from "../state/AppDataProvider.tsx";
import { loadOnboarded } from "../lib/storage.ts";
import { initNotifications, subscribeResponses, subscribeRings } from "../lib/notifications.ts";
import type { OpenRequest } from "../lib/notifications.ts";
import { readAlarmLaunch } from "../lib/alarmSpike.ts";
import { ToastBar } from "../components/ToastBar.tsx";
import { colors } from "../ui/theme.ts";

function NotificationBridge() {
  const router = useRouter();
  const { reload } = useAppData();

  useEffect(() => {
    const open = (req: OpenRequest) => {
      router.push({ pathname: "/alarm/[id]", params: { id: req.alarmId } });
      if (req.pastSheet) router.push({ pathname: "/time", params: { id: req.alarmId, mode: "night" } });
    };
    void initNotifications().then(async (req) => {
      await reload();
      if (req !== null) open(req);
    });
    if (__DEV__) {
      void readAlarmLaunch().then((p) => {
        if (p !== null) Alert.alert("알람 버튼으로 앱이 열렸어요", `알림 ${p.alarmId}\n버튼: ${p.payload ?? "없음"}`);
      });
    }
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
