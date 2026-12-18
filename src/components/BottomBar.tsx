import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, HIT } from "../ui/theme.ts";

// 화면에 고정된 바라 글자가 끝없이 커지면 내용을 가린다. 버튼 높이 안에 들어가는 만큼만 키운다.
const MAX_SCALE = 1.4;

type Action = { label: string; onPress: () => void };
type Props = { primary: Action; secondary: Action };

/** 상세 화면 아래 바: 주 버튼과 보조 버튼 */
export function BottomBar({ primary, secondary }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + 8 }]}>
      <Pressable
        onPress={primary.onPress}
        style={({ pressed }) => [styles.primary, pressed && styles.pressed]}
        accessibilityRole="button"
      >
        <Text style={styles.primaryText} maxFontSizeMultiplier={MAX_SCALE}>{primary.label}</Text>
      </Pressable>
      <Pressable onPress={secondary.onPress} style={styles.secondary} accessibilityRole="button">
        <Text style={styles.secondaryText} maxFontSizeMultiplier={MAX_SCALE}>{secondary.label}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 12,
    paddingHorizontal: 16,
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  primary: {
    minHeight: 52,
    borderRadius: 14,
    backgroundColor: colors.text,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: 0.7 },
  primaryText: { color: colors.onPrimary, fontSize: 17, fontWeight: "600" },
  secondary: { minHeight: HIT, alignItems: "center", justifyContent: "center", marginTop: 4 },
  secondaryText: { color: colors.text, fontSize: 16 },
});
