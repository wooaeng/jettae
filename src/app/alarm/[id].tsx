import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useAppData } from "../../state/AppDataProvider.tsx";
import { useNow } from "../../hooks/useNow.ts";
import {
  alarmStatus,
  atTime,
  formatClock,
  formatCountdown,
  formatDayClock,
  firstAlarmWhen,
  formatGap,
  resolveRule,
  todayLog,
} from "../../lib/schedule.ts";
import type { AlarmStatus } from "../../lib/schedule.ts";
import { PermissionBanner } from "../../components/PermissionBanner.tsx";
import { BottomBar } from "../../components/BottomBar.tsx";
import { scheduleTestRing } from "../../lib/notifications.ts";
import { scheduleTestAlarm } from "../../lib/alarmSpike.ts";
import { colors, HIT } from "../../ui/theme.ts";

type View3 = { top: string; big: string; bottom: string; badge: string | null };

function statusView(s: AlarmStatus, now: number): View3 {
  if (s.kind === "empty") {
    return { top: "첫 기록을 남겨 주세요", big: "--:--", bottom: "마친 뒤 아래 완료를 눌러 주세요", badge: null };
  }
  const line =
    s.last === null
      ? `${formatDayClock(s.nextAt, now)} 첫 알림`
      : `${formatDayClock(s.nextAt, now)} 알림 · 마지막 ${formatDayClock(s.last, now)}`;
  if (s.kind === "missed") return { top: "어젯밤 마지막 기록을 남겨 주세요", big: "--:--", bottom: line, badge: null };
  if (s.kind === "overdue") {
    return { top: "예정 시각이 지났어요", big: formatCountdown(s.nextAt - now), bottom: line, badge: null };
  }
  const base = { top: "다음 알림까지", big: formatCountdown(s.nextAt - now), bottom: line };
  if (s.kind === "bed") return { ...base, badge: "취침 전 마지막 알림" };
  if (s.kind === "wake") return { ...base, badge: `${formatDayClock(s.nextAt, now)}에 알림` };
  if (s.kind === "snooze") return { ...base, badge: "10분 뒤 다시 알림" };
  return { ...base, badge: null };
}

export default function AlarmDetailScreen() {
  const router = useRouter();
  const { id, fresh } = useLocalSearchParams<{ id: string; fresh?: string }>();
  const { data, done, removeRecord } = useAppData();
  const now = useNow(1000);
  const [editingLog, setEditingLog] = useState(false);
  const asked = useRef(false);
  const alarm = data.alarms.find((a) => a.id === id);

  useEffect(() => {
    if (fresh !== "1" || asked.current || !alarm) return;
    asked.current = true;
    router.setParams({ fresh: undefined });
    const when = firstAlarmWhen(Date.now(), resolveRule(alarm, data.defaults));
    Alert.alert("첫 기록을 지금 남길까요?", `지금을 첫 기록으로 남기면 ${when} 첫 알림이 울려요.`, [
      {
        text: "아니요",
        style: "cancel",
        onPress: () => router.push({ pathname: "/time", params: { id: alarm.id, mode: "first" } }),
      },
      { text: "지금 기록", onPress: () => void done(alarm.id) },
    ]);
  }, [fresh, alarm, data.defaults, router, done]);

  if (!alarm) {
    return (
      <View style={styles.missing}>
        <Text style={styles.gray}>지워진 알림이에요.</Text>
      </View>
    );
  }

  const rule = resolveRule(alarm, data.defaults);
  const status = alarmStatus(alarm, data.defaults, now);
  const v = statusView(status, now);
  const entries = todayLog(alarm.log, now);
  const clock = (hhmm: string) => formatClock(atTime(now, hhmm));
  const missed = status.kind === "missed";

  const record = { label: "완료", onPress: () => void done(alarm.id) };
  const other = {
    label: "다른 시각으로 기록",
    onPress: () => router.push({ pathname: "/time", params: { id: alarm.id, mode: missed ? "night" : "past" } }),
  };

  return (
    <View style={styles.screen}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <Pressable
              onPress={() => router.push({ pathname: "/edit", params: { id: alarm.id } })}
              style={styles.navBtn}
              accessibilityRole="button"
            >
              <Text style={styles.headerBtnText}>편집</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.body} contentInsetAdjustmentBehavior="automatic">
        <Text style={styles.title} accessibilityRole="header">
          {alarm.name}
        </Text>
        <Text style={styles.sub}>
          {formatGap(alarm.intervalMin * 60_000)}마다 · {clock(rule.wake)}–{clock(rule.bed)}
        </Text>
        <PermissionBanner />

        <View style={styles.status}>
          <Text style={styles.statusTop}>{v.top}</Text>
          <Text
            style={styles.big}
            accessibilityLabel={`${v.top} ${v.big}`}
            numberOfLines={1}
            adjustsFontSizeToFit
            maxFontSizeMultiplier={1.2}
          >
            {v.big}
          </Text>
          <Text style={styles.gray}>{v.bottom}</Text>
          {v.badge !== null && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{v.badge}</Text>
            </View>
          )}
        </View>

        <View style={styles.groupHead}>
          <Text style={styles.groupTitle}>오늘 · {entries.length}회</Text>
          {entries.length > 0 && (
            <Pressable onPress={() => setEditingLog((e) => !e)} style={styles.headerBtn} accessibilityRole="button">
              <Text style={styles.groupAction}>{editingLog ? "완료" : "편집"}</Text>
            </Pressable>
          )}
        </View>
        <View style={styles.group}>
          {entries.length === 0 ? (
            <Text style={[styles.gray, styles.emptyLog]}>오늘 기록이 없어요.</Text>
          ) : (
            entries.map((e, i) => (
              <View key={`${e.at}-${i}`}>
                {i > 0 && <View style={styles.sep} />}
                <View style={styles.logRow}>
                  <Text style={styles.logTime}>{formatClock(e.at)}</Text>
                  <Text style={[styles.gray, styles.flex]}>{e.gapMs === null ? "" : `${formatGap(e.gapMs)} 간격`}</Text>
                  {editingLog && (
                    <Pressable
                      onPress={() => void removeRecord(alarm.id, e.at)}
                      style={styles.headerBtn}
                      accessibilityRole="button"
                      accessibilityLabel={`${formatClock(e.at)} 기록 삭제`}
                    >
                      <Text style={styles.groupAction}>삭제</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ))
          )}
        </View>

        {__DEV__ && (
          <Pressable
            onPress={() =>
              scheduleTestRing(alarm, data.defaults, 60).catch(() => Alert.alert("알림을 예약하지 못했어요"))
            }
            style={styles.devBtn}
          >
            <Text style={styles.gray}>개발용: 1분 뒤 이 알림 울리기</Text>
          </Pressable>
        )}
        {__DEV__ && (
          <Pressable
            onPress={() =>
              scheduleTestAlarm(alarm, data.defaults, 60).then(
                () => Alert.alert("1분 뒤 알람으로 울려요", "잠금화면으로 두고 기다려 보세요."),
                (e: unknown) => Alert.alert("알람을 예약하지 못했어요", e instanceof Error ? e.message : String(e)),
              )
            }
            style={styles.devBtn}
          >
            <Text style={styles.gray}>개발용: 1분 뒤 알람으로 울리기</Text>
          </Pressable>
        )}
      </ScrollView>
      <BottomBar primary={missed ? other : record} secondary={missed ? record : other} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  missing: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg },
  body: { paddingBottom: 180 },
  title: { fontSize: 34, fontWeight: "700", color: colors.text, marginHorizontal: 16 },
  sub: { fontSize: 15, color: colors.gray, marginHorizontal: 16, marginTop: 4, marginBottom: 16 },
  status: { alignItems: "center", paddingVertical: 24, marginHorizontal: 16 },
  statusTop: { fontSize: 15, color: colors.gray },
  big: { fontSize: 64, fontWeight: "200", color: colors.text, fontVariant: ["tabular-nums"], marginVertical: 4 },
  gray: { fontSize: 15, color: colors.gray },
  badge: { marginTop: 12, borderRadius: 999, borderWidth: 1, borderColor: colors.line, paddingHorizontal: 12, paddingVertical: 6 },
  badgeText: { fontSize: 14, color: colors.text },
  groupHead: { flexDirection: "row", alignItems: "center", marginHorizontal: 32, marginTop: 16, marginBottom: 2 },
  groupTitle: { flex: 1, fontSize: 13, color: colors.gray },
  groupAction: { fontSize: 15, color: colors.text },
  group: { backgroundColor: colors.card, borderRadius: 12, marginHorizontal: 16, overflow: "hidden" },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 16 },
  logRow: { flexDirection: "row", alignItems: "center", minHeight: HIT + 4, paddingHorizontal: 16, gap: 12 },
  logTime: { fontSize: 17, color: colors.text, fontVariant: ["tabular-nums"] },
  flex: { flex: 1 },
  emptyLog: { padding: 16 },
  headerBtn: { minHeight: HIT, minWidth: HIT, justifyContent: "center", alignItems: "flex-end" },
  navBtn: { minHeight: HIT, minWidth: HIT, paddingHorizontal: 12, justifyContent: "center", alignItems: "center" },
  headerBtnText: { fontSize: 17, color: colors.text },
  devBtn: { marginTop: 24, alignItems: "center", minHeight: HIT, justifyContent: "center" },
});
