import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAppData } from "../state/AppDataProvider.tsx";
import { saveOnboarded } from "../lib/storage.ts";
import { formatGap } from "../lib/schedule.ts";
import { colors, HIT } from "../ui/theme.ts";

// 예시는 글로만 보여 주고 알림으로 만들어 두지 않는다. 누르면 그 값이 채워진 "새 알림" 시트가 열린다.
const EXAMPLES = [
  { name: "물 마시기", interval: 60 },
  { name: "스트레칭", interval: 120 },
  { name: "화장실", interval: 150 },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { requestPermission } = useAppData();
  const [page, setPage] = useState(0);

  const finish = async (example?: { name: string; interval: number }) => {
    await saveOnboarded();
    router.replace("/");
    router.push(example ? { pathname: "/edit", params: { name: example.name, interval: String(example.interval) } } : "/edit");
  };

  const pages = [
    {
      title: "마친 시각부터 다음 알림을 잡아요",
      body: "반복해서 하는 일을 끝내고 완료를 누르면, 그 시각에 간격을 더해 다음 알림이 울려요. 늦게 하면 뒤로 밀리고, 일찍 하면 앞당겨져요.",
      primary: { label: "다음", onPress: () => setPage(1) },
      secondary: null,
    },
    {
      title: "알람을 울려도 될까요?",
      body: "다음 알림은 아이폰 알람처럼 울려요. 앱을 닫아 두거나 무음모드, 잠금화면에서도 울리려면 알람 권한이 필요해요. 취침 시각 이후에는 울리지 않아요.",
      primary: { label: "알람 허용", onPress: () => void requestPermission().then(() => setPage(2)) },
      // "나중에"는 거부로 처리하지 않는다. 첫 알림을 저장할 때 한 번 더 묻는다.
      secondary: { label: "나중에", onPress: () => setPage(2) },
    },
    {
      title: "첫 알림을 만들어 주세요",
      body: "이름과 간격만 정하면 돼요. 예:",
      primary: { label: "알림 만들기", onPress: () => void finish() },
      secondary: null,
    },
  ];
  const p = pages[page];

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}>
      <Text style={styles.step}>{page + 1} / 3</Text>
      <View style={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {p.title}
        </Text>
        <Text style={styles.body}>{p.body}</Text>
        {page === 2 && (
          <View style={styles.group}>
            {EXAMPLES.map((e, i) => (
              <View key={e.name}>
                {i > 0 && <View style={styles.sep} />}
                <Pressable onPress={() => void finish(e)} style={styles.example} accessibilityRole="button">
                  <Text style={styles.exampleName}>{e.name}</Text>
                  <Text style={styles.exampleGap}>{formatGap(e.interval * 60_000)}마다</Text>
                </Pressable>
              </View>
            ))}
          </View>
        )}
      </View>
      <Pressable onPress={p.primary.onPress} style={styles.primary} accessibilityRole="button">
        <Text style={styles.primaryText}>{p.primary.label}</Text>
      </Pressable>
      <View style={styles.secondarySlot}>
        {p.secondary !== null && (
          <Pressable onPress={p.secondary.onPress} style={styles.secondary} accessibilityRole="button">
            <Text style={styles.secondaryText}>{p.secondary.label}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 24 },
  step: { fontSize: 15, color: colors.gray },
  content: { flex: 1, justifyContent: "center" },
  title: { fontSize: 30, fontWeight: "700", color: colors.text },
  body: { fontSize: 17, lineHeight: 25, color: colors.gray, marginTop: 12 },
  group: { backgroundColor: colors.card, borderRadius: 12, marginTop: 16, overflow: "hidden" },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 16 },
  example: { flexDirection: "row", alignItems: "center", minHeight: HIT + 8, paddingHorizontal: 16 },
  exampleName: { flex: 1, fontSize: 17, color: colors.text },
  exampleGap: { fontSize: 15, color: colors.gray },
  primary: { minHeight: 52, borderRadius: 14, backgroundColor: colors.text, alignItems: "center", justifyContent: "center" },
  primaryText: { color: colors.onPrimary, fontSize: 17, fontWeight: "600" },
  secondarySlot: { minHeight: HIT, marginTop: 4 },
  secondary: { minHeight: HIT, alignItems: "center", justifyContent: "center" },
  secondaryText: { color: colors.text, fontSize: 16 },
});
