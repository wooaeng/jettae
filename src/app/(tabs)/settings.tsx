import { useEffect, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppData } from "../../state/AppDataProvider.tsx";
import { previewNotification } from "../../lib/notifications.ts";
import type { PermissionState } from "../../lib/notifications.ts";
import { TimeField } from "../../components/TimeField.tsx";
import { colors, HIT } from "../../ui/theme.ts";

const PERMISSION_TEXT: Record<PermissionState, string> = {
  granted: "켜져 있어요",
  denied: "꺼져 있어요",
  undetermined: "아직 정하지 않았어요",
};

type Preview = "idle" | "sent" | "failed" | "off";

const PREVIEW_TEXT: Record<Preview, string> = {
  idle: "3초 뒤 실제 알림 모양과 소리를 한 번 보여 줘요. 기록에는 남지 않아요.",
  sent: "3초 뒤에 울려요.",
  failed: "알림을 보내지 못했어요. 잠시 뒤 다시 눌러 주세요.",
  off: "알람이 꺼져 있어요. 위의 [켜기]로 알람을 켠 뒤 다시 눌러 주세요.",
};

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const { data, permission, requestPermission, changeDefaults } = useAppData();
  const [sameWarn, setSameWarn] = useState(false);
  const [preview, setPreview] = useState<Preview>("idle");
  const d = data.defaults;

  const setTimes = (wake: string, bed: string) => {
    // 기상과 취침이 같으면 하루 종일인지 실수인지 알 수 없어 저장하지 않는다.
    if (wake === bed) return setSameWarn(true);
    setSameWarn(false);
    void changeDefaults({ wake, bed });
  };

  // 울릴 때쯤 안내를 처음 문구로 되돌린다.
  useEffect(() => {
    if (preview !== "sent") return;
    const t = setTimeout(() => setPreview("idle"), 4000);
    return () => clearTimeout(t);
  }, [preview]);

  const runPreview = async () => {
    // 권한이 없으면 예약은 되어도 울리지 않아서, 다시 눌러도 소용없다는 걸 먼저 알린다.
    if (permission !== "granted") return setPreview("off");
    setPreview((await previewNotification()) ? "sent" : "failed");
  };

  const turnOn = () => {
    // 앱 안에서 다시 물을 수 없으면 iOS 설정 앱의 제때 화면으로 보낸다.
    if (permission === "undetermined") void requestPermission();
    else void Linking.openSettings();
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingTop: insets.top, paddingBottom: 160 }}>
      <Text style={styles.title} accessibilityRole="header">
        설정
      </Text>

      <Text style={styles.groupTitle}>기본 시각</Text>
      <View style={styles.group}>
        <TimeField label="기상" hint="첫 알림이 울리는 시각" value={d.wake} onChange={(w) => setTimes(w, d.bed)} />
        <View style={styles.sep} />
        <TimeField label="취침" hint="이후로는 알리지 않아요" value={d.bed} onChange={(b) => setTimes(d.wake, b)} />
      </View>
      <Text style={styles.footer}>
        {sameWarn ? "기상과 취침 시각이 같아요. 다르게 골라 주세요." : "모든 알림에 쓰여요. 알림마다 따로 바꿀 수도 있어요."}
      </Text>

      <Text style={styles.groupTitle}>알림</Text>
      <View style={styles.group}>
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.label}>알람 권한</Text>
            <Text style={styles.hint}>{PERMISSION_TEXT[permission]}</Text>
          </View>
          {permission !== "granted" && (
            <Pressable onPress={turnOn} style={styles.btn} accessibilityRole="button">
              <Text style={styles.btnText}>켜기</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.sep} />
        <Pressable
          onPress={() => void runPreview()}
          style={({ pressed }) => [styles.row, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <View style={styles.flex}>
            <Text style={styles.label}>알림 미리 듣기</Text>
            <Text style={styles.hint} accessibilityLiveRegion="polite">
              {PREVIEW_TEXT[preview]}
            </Text>
          </View>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  title: { fontSize: 34, fontWeight: "700", color: colors.text, marginHorizontal: 16, marginTop: 8 },
  groupTitle: { fontSize: 13, color: colors.gray, marginTop: 24, marginBottom: 6, marginHorizontal: 32 },
  group: { backgroundColor: colors.card, borderRadius: 12, marginHorizontal: 16, overflow: "hidden" },
  footer: { fontSize: 13, color: colors.gray, marginTop: 6, marginHorizontal: 32 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 16 },
  row: { flexDirection: "row", alignItems: "center", minHeight: HIT + 8, paddingHorizontal: 16, paddingVertical: 8 },
  pressed: { backgroundColor: colors.pressed },
  flex: { flex: 1 },
  label: { fontSize: 17, color: colors.text },
  hint: { fontSize: 13, color: colors.gray, marginTop: 2 },
  btn: { minHeight: HIT, minWidth: HIT, justifyContent: "center", alignItems: "flex-end" },
  btnText: { fontSize: 17, fontWeight: "600", color: colors.text },
});
