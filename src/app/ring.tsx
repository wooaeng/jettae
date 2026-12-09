import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppData } from "../state/AppDataProvider.tsx";
import { formatClock } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

/** 앱을 연 채로 알림이 울렸을 때 배너 대신 보여 주는 시트 */
export default function RingSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, done, snooze } = useAppData();
  const alarm = data.alarms.find((a) => a.id === id);
  if (!alarm) return null;

  const last = alarm.log.length > 0 ? `마지막 기록은 ${formatClock(Math.max(...alarm.log))}이에요.` : "첫 알림이에요.";
  const act = (fn: (id: string) => Promise<void>) => () => {
    router.back();
    void fn(alarm.id);
  };

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
      <Text style={styles.title} accessibilityRole="header">
        {alarm.name}
      </Text>
      <Text style={styles.body}>할 시간이에요. {last}</Text>
      <Pressable onPress={act(done)} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>완료</Text>
      </Pressable>
      <Pressable onPress={act(snooze)} style={styles.secondary} accessibilityRole="button">
        <Text style={styles.secondaryText}>10분 뒤 다시</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.card, paddingHorizontal: 20, paddingTop: 28 },
  title: { fontSize: 26, fontWeight: "700", color: colors.text, textAlign: "center" },
  body: { fontSize: 16, color: colors.gray, textAlign: "center", marginTop: 8, marginBottom: 24 },
  primary: { minHeight: 52, borderRadius: 14, backgroundColor: colors.text, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.onPrimary, fontSize: 17, fontWeight: "600" },
  secondary: { minHeight: HIT, alignItems: "center", justifyContent: "center", marginTop: 4 },
  secondaryText: { color: colors.text, fontSize: 16 },
});
