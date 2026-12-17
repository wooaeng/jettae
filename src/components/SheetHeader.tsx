import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, HIT } from "../ui/theme.ts";

type Props = { title: string; onCancel: () => void; onSave: () => void; saveDisabled?: boolean };

/** 시트 위쪽 바: [취소] · 제목 · [저장] */
export function SheetHeader({ title, onCancel, onSave, saveDisabled = false }: Props) {
  return (
    // 시트는 "헤더 하나 + ScrollView"로 놓여야 한다. 배경 없는 View는 납작하게 합쳐져
    // 버튼들이 따로 놓이므로 합쳐지지 않게 막는다.
    <View style={styles.bar} collapsable={false}>
      <Pressable onPress={onCancel} style={styles.side} accessibilityRole="button">
        <Text style={styles.cancel}>취소</Text>
      </Pressable>
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Pressable
        onPress={onSave}
        disabled={saveDisabled}
        style={[styles.side, styles.right]}
        accessibilityRole="button"
        accessibilityState={{ disabled: saveDisabled }}
      >
        <Text style={[styles.save, saveDisabled && styles.off]}>저장</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", alignItems: "center", paddingHorizontal: 8, paddingTop: 12, paddingBottom: 8 },
  side: { minWidth: 72, minHeight: HIT, justifyContent: "center", paddingHorizontal: 8 },
  right: { alignItems: "flex-end" },
  title: { flex: 1, textAlign: "center", fontSize: 17, fontWeight: "600", color: colors.text },
  cancel: { fontSize: 17, color: colors.text },
  save: { fontSize: 17, fontWeight: "600", color: colors.text },
  off: { color: colors.gray },
});
