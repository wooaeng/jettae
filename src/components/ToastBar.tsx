import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppData } from "../state/AppDataProvider.tsx";
import { formatClock } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

// 탭 바와 하단 버튼 바를 가리지 않도록 그 위에 띄운다.
const ABOVE_BARS = 96;

export function ToastBar() {
  const { toast, undo } = useAppData();
  const insets = useSafeAreaInsets();
  if (toast === null) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + ABOVE_BARS }]}>
      <View style={styles.toast} accessibilityLiveRegion="polite">
        <Text style={styles.text} numberOfLines={2}>
          {toast.name} · {formatClock(toast.at)}에 기록했어요
        </Text>
        <Pressable onPress={() => void undo(toast)} hitSlop={8} style={styles.undo} accessibilityRole="button">
          <Text style={styles.undoText}>되돌리기</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: "absolute", left: 16, right: 16, alignItems: "center" },
  toast: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(28,28,30,0.94)",
    borderRadius: 14,
    paddingLeft: 16,
    paddingRight: 6,
    minHeight: HIT + 8,
    width: "100%",
  },
  text: { flex: 1, color: colors.onPrimary, fontSize: 15 },
  undo: { minHeight: HIT, minWidth: HIT, justifyContent: "center", paddingHorizontal: 10 },
  undoText: { color: colors.onPrimary, fontSize: 15, fontWeight: "600" },
});
