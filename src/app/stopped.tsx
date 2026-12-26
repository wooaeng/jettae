import { Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppData } from "../state/AppDataProvider.tsx";
import { formatClock } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

/** 알람 화면에서 [멈추기]로 앱이 열렸을 때, 이번 알람을 어떻게 기록할지 묻는다. */
export default function StoppedSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, at } = useLocalSearchParams<{ id: string; at?: string }>();
  const { data, done, snooze } = useAppData();
  const alarm = data.alarms.find((a) => a.id === id);
  const stoppedAt = Number(at);

  if (!alarm || !Number.isFinite(stoppedAt)) return null;

  const record = async () => {
    await done(alarm.id, stoppedAt);
    router.back();
  };
  const later = async () => {
    await snooze(alarm.id);
    router.back();
  };
  // 시각을 고르는 시트로 바꿔 열어, 닫으면 곧바로 목록으로 돌아가게 한다.
  const other = () => router.replace({ pathname: "/time", params: { id: alarm.id } });

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
      <Text style={styles.title} accessibilityRole="header">
        완료로 기록할까요?
      </Text>
      <Text style={styles.body}>
        {alarm.name} · {formatClock(stoppedAt)}에 멈췄어요
      </Text>
      <Pressable onPress={() => void record()} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>완료</Text>
      </Pressable>
      <Pressable onPress={other} style={styles.option} accessibilityRole="button">
        <Text style={styles.optionText}>다른 시각으로 기록</Text>
      </Pressable>
      <Pressable onPress={() => void later()} style={styles.option} accessibilityRole="button">
        <Text style={styles.optionText}>10분 뒤 다시</Text>
      </Pressable>
      <Pressable onPress={() => router.back()} style={styles.option} accessibilityRole="button">
        <Text style={styles.closeText}>닫기</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.card, paddingHorizontal: 20, paddingTop: 28 },
  title: { fontSize: 22, fontWeight: "700", color: colors.text, textAlign: "center" },
  body: { fontSize: 15, color: colors.gray, textAlign: "center", marginTop: 6, marginBottom: 20 },
  primary: { minHeight: 52, borderRadius: 14, backgroundColor: colors.text, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.onPrimary, fontSize: 17, fontWeight: "600" },
  option: { minHeight: HIT, alignItems: "center", justifyContent: "center", marginTop: 4 },
  optionText: { color: colors.text, fontSize: 16 },
  closeText: { color: colors.gray, fontSize: 16 },
});
