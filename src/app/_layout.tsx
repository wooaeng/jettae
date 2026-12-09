import { useEffect } from "react";
import { DarkTheme, Stack, ThemeProvider, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppDataProvider, useAppData } from "../state/AppDataProvider.tsx";
import { initNotifications, subscribeResponses, subscribeRings } from "../lib/notifications.ts";
import type { OpenRequest } from "../lib/notifications.ts";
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
