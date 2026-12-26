import DateTimePicker from "@react-native-community/datetimepicker";
import { StyleSheet, Text, View } from "react-native";
import { atTime, toHHMM } from "../lib/schedule.ts";
import { useLargeText } from "../hooks/useLargeText.ts";
import { colors, HIT } from "../ui/theme.ts";

type Props = { label: string; hint?: string; value: string; onChange: (hhmm: string) => void };

/** 목록 한 줄짜리 시각 선택. 누르면 iOS 기본 시각 선택이 열린다. */
export function TimeField({ label, hint, value, onChange }: Props) {
  // 큰 글자에서는 시각 버튼이 잘리지 않도록 설명 아래 줄로 내린다.
  const large = useLargeText();
  return (
    <View style={large ? styles.stack : styles.row}>
      <View style={large ? null : styles.left}>
        <Text style={styles.label}>{label}</Text>
        {hint !== undefined && <Text style={styles.hint}>{hint}</Text>}
      </View>
      <DateTimePicker
        mode="time"
        display="compact"
        locale="ko-KR"
        themeVariant="dark"
        minuteInterval={1}
        value={new Date(atTime(Date.now(), value))}
        onValueChange={(_, d) => onChange(toHHMM(d.getTime()))}
        accessibilityLabel={label}
        style={large ? styles.pickerBelow : undefined}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", minHeight: HIT + 4, paddingHorizontal: 16, paddingVertical: 6 },
  stack: { paddingHorizontal: 16, paddingVertical: 10, gap: 8 },
  left: { flex: 1 },
  pickerBelow: { alignSelf: "stretch" },
  label: { fontSize: 17, color: colors.text },
  hint: { fontSize: 13, color: colors.gray, marginTop: 2 },
});
