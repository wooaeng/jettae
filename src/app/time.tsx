import { useState } from "react";
import { Alert, Pressable, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import DateTimePicker from "@react-native-community/datetimepicker";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppData } from "../state/AppDataProvider.tsx";
import { atTime, clampToAwake, formatDayClock, pastAt, pastIsYesterday, resolveRule, toHHMM, upcomingAt } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

type Mode = "past" | "night" | "first";

const TEXT: Record<Mode, { title: string; body: string; cancel: string }> = {
  past: { title: "마친 시각", body: "그 시각부터 다음 알림을 다시 잡아요.", cancel: "취소" },
  night: { title: "어젯밤 마지막 시각", body: "그 시각부터 다음 알림을 다시 잡아요.", cancel: "취소" },
  first: {
    title: "첫 알림은 언제 울릴까요?",
    body: "고른 시각에 첫 알림이 한 번 울리고, 그 뒤로는 완료한 시각을 기준으로 울려요.",
    cancel: "나중에",
  },
};

export default function TimeSheet() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, mode: rawMode } = useLocalSearchParams<{ id: string; mode?: string }>();
  const mode: Mode = rawMode === "night" || rawMode === "first" ? rawMode : "past";
  const { data, done, chooseFirstAt } = useAppData();
  const alarm = data.alarms.find((a) => a.id === id);

  const [hhmm, setHhmm] = useState(() => {
    const now = Date.now();
    if (!alarm) return toHHMM(now);
    if (mode === "night") return resolveRule(alarm, data.defaults).bed;
    if (mode === "first") return toHHMM(now + alarm.intervalMin * 60_000);
    return toHHMM(now - 10 * 60_000);
  });

  if (!alarm) return null;
  const rule = resolveRule(alarm, data.defaults);
  const t = TEXT[mode];

  const firstAt = mode === "first" ? clampToAwake(upcomingAt(hhmm, Date.now()), rule) : null;
  const moved = firstAt !== null && firstAt !== upcomingAt(hhmm, Date.now());

  const save = async () => {
    if (firstAt !== null) await chooseFirstAt(alarm.id, firstAt);
    else await done(alarm.id, pastAt(hhmm, Date.now()));
    router.back();
  };

  // 지금보다 늦은 시각은 어제로 기록되므로, 안내를 못 보고 저장하지 않도록 한 번 더 묻는다.
  const onSave = () => {
    const now = Date.now();
    if (firstAt !== null || !pastIsYesterday(hhmm, now)) {
      void save();
      return;
    }
    Alert.alert(`${formatDayClock(pastAt(hhmm, now), now)}에 마친 것으로 기록할까요?`, undefined, [
      { text: "기록", onPress: () => void save() },
      { text: "취소" },
    ]);
  };

  return (
    <View style={[styles.sheet, { paddingBottom: insets.bottom + 12 }]}>
      <Text style={styles.title} accessibilityRole="header">
        {t.title}
      </Text>
      <Text style={styles.body}>{t.body}</Text>
      <DateTimePicker
        mode="time"
        display="spinner"
        locale="ko-KR"
        themeVariant="dark"
        value={new Date(atTime(Date.now(), hhmm))}
        onValueChange={(_, d) => setHhmm(toHHMM(d.getTime()))}
        style={styles.picker}
      />
      <Text style={styles.hint}>
        {firstAt !== null
          ? moved
            ? `깨어 있는 시간 밖이라 ${formatDayClock(firstAt, Date.now())}에 울려요.`
            : `${formatDayClock(firstAt, Date.now())}에 울려요.`
          : `${formatDayClock(pastAt(hhmm, Date.now()), Date.now())}에 마친 것으로 기록해요.`}
      </Text>
      <Pressable onPress={onSave} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>저장</Text>
      </Pressable>
      <Pressable onPress={() => router.back()} style={styles.secondary} accessibilityRole="button">
        <Text style={styles.secondaryText}>{t.cancel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.card, paddingHorizontal: 20, paddingTop: 28 },
  title: { fontSize: 22, fontWeight: "700", color: colors.text, textAlign: "center" },
  body: { fontSize: 15, color: colors.gray, textAlign: "center", marginTop: 6 },
  picker: { alignSelf: "center", marginVertical: 4 },
  hint: { fontSize: 14, color: colors.gray, textAlign: "center", marginBottom: 16 },
  primary: { minHeight: 52, borderRadius: 14, backgroundColor: colors.text, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.onPrimary, fontSize: 17, fontWeight: "600" },
  secondary: { minHeight: HIT, alignItems: "center", justifyContent: "center", marginTop: 4 },
  secondaryText: { color: colors.text, fontSize: 16 },
});
