import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useEffect, useState } from "react";
import { useAppData } from "../../state/AppDataProvider.tsx";
import { useNow } from "../../hooks/useNow.ts";
import { loadOnboarded } from "../../lib/storage.ts";
import { MAX_ALARMS } from "../../lib/schedule.ts";
import { AlarmRow } from "../../components/AlarmRow.tsx";
import { PermissionBanner } from "../../components/PermissionBanner.tsx";
import { colors, HIT } from "../../ui/theme.ts";

export default function AlarmListScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { ready, data, done } = useAppData();
  // 목록은 분 단위로만 보여 주므로 15초마다 다시 그려도 충분하다.
  const now = useNow(15_000);
  const [onboarded, setOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    void loadOnboarded().then(setOnboarded);
  }, []);

  // 처음 실행이면 튜토리얼로 보내는 일은 루트 레이아웃(OnboardingGate)이 한다. 탭 안에서는 이동이 되지 않는다.
  if (!ready || onboarded !== true) return <View style={styles.screen} />;

  const add = () => {
    if (data.alarms.length >= MAX_ALARMS) {
      Alert.alert(`알림은 ${MAX_ALARMS}개까지 만들 수 있어요. 안 쓰는 알림을 지우고 만들어 주세요.`, undefined, [
        { text: "확인" },
      ]);
      return;
    }
    router.push("/edit");
  };

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          알림
        </Text>
        <Pressable onPress={add} style={styles.plus} accessibilityRole="button" accessibilityLabel="알림 추가">
          <Text style={styles.plusText}>+</Text>
        </Pressable>
      </View>
      <PermissionBanner />
      {data.alarms.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>알림이 없어요</Text>
          <Text style={styles.emptyBody}>오른쪽 위 +를 눌러 만들어 주세요.</Text>
        </View>
      ) : (
        // 알림은 20개까지라 FlatList 없이 한 묶음으로 그린다.
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.group}>
            {data.alarms.map((item, i) => (
              <View key={item.id}>
                {i > 0 && <View style={styles.sep} />}
                <AlarmRow
                  alarm={item}
                  defaults={data.defaults}
                  now={now}
                  onOpen={() => router.push({ pathname: "/alarm/[id]", params: { id: item.id } })}
                  onDone={() => void done(item.id)}
                />
              </View>
            ))}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 },
  title: { flex: 1, fontSize: 34, fontWeight: "700", color: colors.text },
  plus: { minWidth: HIT, minHeight: HIT, alignItems: "center", justifyContent: "center" },
  plusText: { fontSize: 32, fontWeight: "300", color: colors.text },
  scroll: { paddingBottom: 160 },
  group: { marginHorizontal: 16, borderRadius: 12, overflow: "hidden" },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 16 },
  empty: { flex: 1, alignItems: "center", justifyContent: "center", paddingBottom: 80 },
  emptyTitle: { fontSize: 20, fontWeight: "600", color: colors.text },
  emptyBody: { fontSize: 15, color: colors.gray, marginTop: 6 },
});
