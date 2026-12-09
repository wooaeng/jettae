import { Pressable, StyleSheet, Text, View } from "react-native";
import { formatGap, INTERVAL_STEP, MAX_INTERVAL, MIN_INTERVAL } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

type Props = { value: number; onChange: (min: number) => void };

export function IntervalStepper({ value, onChange }: Props) {
  const canDown = value > MIN_INTERVAL;
  const canUp = value < MAX_INTERVAL;
  return (
    <View style={styles.row}>
      <Text style={styles.label}>간격</Text>
      <Text style={styles.value} accessibilityLiveRegion="polite">
        {formatGap(value * 60_000)}
      </Text>
      <View style={styles.buttons}>
        <Pressable
          disabled={!canDown}
          onPress={() => onChange(value - INTERVAL_STEP)}
          style={[styles.btn, !canDown && styles.off]}
          accessibilityRole="button"
          accessibilityLabel="간격 줄이기"
        >
          <Text style={styles.btnText}>−</Text>
        </Pressable>
        <View style={styles.divider} />
        <Pressable
          disabled={!canUp}
          onPress={() => onChange(value + INTERVAL_STEP)}
          style={[styles.btn, !canUp && styles.off]}
          accessibilityRole="button"
          accessibilityLabel="간격 늘리기"
        >
          <Text style={styles.btnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", minHeight: HIT + 8, paddingHorizontal: 16, gap: 12 },
  label: { fontSize: 17, color: colors.text },
  value: { flex: 1, fontSize: 17, color: colors.gray, textAlign: "right", fontVariant: ["tabular-nums"] },
  buttons: { flexDirection: "row", alignItems: "center", backgroundColor: colors.pressed, borderRadius: 8 },
  btn: { minWidth: HIT + 4, minHeight: 36, alignItems: "center", justifyContent: "center" },
  off: { opacity: 0.3 },
  btnText: { fontSize: 22, color: colors.text },
  divider: { width: StyleSheet.hairlineWidth, height: 18, backgroundColor: colors.line },
});
