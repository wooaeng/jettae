import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { useAppData } from "../state/AppDataProvider.tsx";
import { colors, HIT } from "../ui/theme.ts";

/** 알람 권한이 거부된 때만 보인다(일반 알림 권한은 따지지 않는다). 아직 정하지 않은 상태는 첫 알림 저장 때 다시 묻는다. */
export function PermissionBanner() {
  const { permission } = useAppData();
  if (permission !== "denied") return null;
  return (
    <View style={styles.banner}>
      <Text style={styles.text}>알람이 꺼져 있어요. 설정에서 켜야 제때 울려 드릴 수 있어요.</Text>
      <Pressable onPress={() => void Linking.openSettings()} style={styles.button} accessibilityRole="button">
        <Text style={styles.buttonText}>설정</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 12,
    paddingLeft: 16,
    paddingRight: 8,
    paddingVertical: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  text: { flex: 1, fontSize: 15, color: colors.text },
  button: { minHeight: HIT, minWidth: HIT, justifyContent: "center", paddingHorizontal: 8 },
  buttonText: { fontSize: 15, fontWeight: "600", color: colors.text },
});
