import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePathname } from "expo-router";
import { useAppData } from "../state/AppDataProvider.tsx";
import { formatClock } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

// 탭 바나 상세의 하단 버튼 바를 가리지 않도록 그 위에 띄운다.
// 상세의 하단 바는 탭 바보다 높다(위 여백 12 + 주 버튼 52 + 4 + 보조 버튼 44 + 아래 여백 8 = 120).
const ABOVE_TAB_BAR = 96;
const ABOVE_BOTTOM_BAR = 128;

export function ToastBar() {
  const { toast, undo } = useAppData();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  if (toast === null) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { bottom: insets.bottom + (pathname.startsWith("/alarm/") ? ABOVE_BOTTOM_BAR : ABOVE_TAB_BAR) }]}>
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
    backgroundColor: colors.toastBg,
    borderRadius: 14,
    paddingLeft: 16,
    paddingRight: 6,
    minHeight: HIT + 8,
    width: "100%",
  },
  text: { flex: 1, color: colors.text, fontSize: 15 },
  undo: { minHeight: HIT, minWidth: HIT, justifyContent: "center", paddingHorizontal: 10 },
  undoText: { color: colors.text, fontSize: 15, fontWeight: "600" },
});
