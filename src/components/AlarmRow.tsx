import { Pressable, StyleSheet, Text, View } from "react-native";
import { alarmStatus, formatDayClock, formatGap, formatRemainingMin } from "../lib/schedule.ts";
import type { Alarm, Defaults } from "../lib/schedule.ts";
import { useLargeText } from "../hooks/useLargeText.ts";
import { colors, HIT } from "../ui/theme.ts";

type Props = {
  alarm: Alarm;
  defaults: Defaults;
  now: number;
  onOpen: () => void;
  onDone: () => void;
};

function rightText(alarm: Alarm, defaults: Defaults, now: number): { big: string; small: string | null } {
  const s = alarmStatus(alarm, defaults, now);
  if (s.kind === "empty") return { big: "기록 없음", small: null };
  if (s.kind === "overdue") return { big: "지났어요", small: `${formatGap(now - s.nextAt)} 지남` };
  if (s.kind === "missed") return { big: "기록을 남겨 주세요", small: `${formatDayClock(s.nextAt, now)} 알림` };
  const big = `${formatRemainingMin(s.nextAt - now)} 뒤`;
  if (s.kind === "snooze") return { big, small: "10분 뒤 다시 알림" };
  return { big, small: formatDayClock(s.nextAt, now) };
}

export function AlarmRow({ alarm, defaults, now, onOpen, onDone }: Props) {
  const r = rightText(alarm, defaults, now);
  const large = useLargeText();
  const name = (
    <View style={large ? null : styles.left}>
      <Text style={styles.name} numberOfLines={large ? 2 : 1}>
        {alarm.name}
      </Text>
      <Text style={styles.gray}>{formatGap(alarm.intervalMin * 60_000)}마다</Text>
    </View>
  );
  const remaining = (
    <View style={large ? styles.left : styles.right}>
      <Text style={styles.big} numberOfLines={large ? 2 : 1}>
        {r.big}
      </Text>
      {r.small !== null && <Text style={styles.gray}>{r.small}</Text>}
    </View>
  );
  const chip = (
    <Pressable
      onPress={onDone}
      style={({ pressed }) => [styles.chip, pressed && styles.chipPressed]}
      accessibilityRole="button"
      accessibilityLabel={`${alarm.name} 완료`}
    >
      <Text style={styles.chipText}>완료</Text>
    </Pressable>
  );
  const open = ({ pressed }: { pressed: boolean }) => [large ? styles.stack : styles.row, pressed && styles.pressed];
  // 큰 글자에서는 이름을 한 줄 전체에 두고, 남은 시간과 [완료]를 그 아래 줄로 내린다.
  return (
    <Pressable onPress={onOpen} style={open} accessibilityRole="button">
      {name}
      {large ? (
        <View style={styles.under}>
          {remaining}
          {chip}
        </View>
      ) : (
        <>
          {remaining}
          {chip}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    paddingLeft: 16,
    paddingRight: 12,
    paddingVertical: 12,
    gap: 12,
    minHeight: 64,
  },
  stack: { backgroundColor: colors.card, paddingLeft: 16, paddingRight: 12, paddingVertical: 12, gap: 8 },
  under: { flexDirection: "row", alignItems: "center", gap: 12 },
  pressed: { backgroundColor: colors.pressed },
  left: { flex: 1 },
  right: { alignItems: "flex-end", flexShrink: 1 },
  name: { fontSize: 20, fontWeight: "600", color: colors.text },
  big: { fontSize: 17, color: colors.text, fontVariant: ["tabular-nums"] },
  gray: { fontSize: 14, color: colors.gray, marginTop: 2 },
  chip: {
    minHeight: HIT,
    minWidth: 64,
    borderRadius: HIT / 2,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 14,
  },
  chipPressed: { opacity: 0.7 },
  chipText: { color: colors.onPrimary, fontSize: 16, fontWeight: "600" },
});
