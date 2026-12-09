import DateTimePicker from "@react-native-community/datetimepicker";
import { StyleSheet, Text, View } from "react-native";
import { atTime, toHHMM } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

type Props = { label: string; hint?: string; value: string; onChange: (hhmm: string) => void };

/** 목록 한 줄짜리 시각 선택. 누르면 iOS 기본 시각 선택이 열린다. */
export function TimeField({ label, hint, value, onChange }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.left}>
        <Text style={styles.label}>{label}</Text>
        {hint !== undefined && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <DateTimePicker
        mode="time"
        display="compact"
        locale="ko-KR"
        themeVariant="dark"
        minuteInterval={5}
        value={new Date(atTime(Date.now(), value))}
        onValueChange={(_, d) => onChange(toHHMM(d.getTime()))}
        accessibilityLabel={label}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", minHeight: HIT + 4, paddingHorizontal: 16, paddingVertical: 6 },
  left: { flex: 1 },
  label: { fontSize: 17, color: colors.text },
  hint: { fontSize: 13, color: colors.gray, marginTop: 2 },
});
