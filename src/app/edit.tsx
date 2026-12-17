import { useRef, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { useLocalSearchParams, usePreventRemove, useRouter } from "expo-router";
import { useAppData } from "../state/AppDataProvider.tsx";
import { DEFAULT_SETTINGS, formatClock, atTime, snapInterval } from "../lib/schedule.ts";
import { SheetHeader } from "../components/SheetHeader.tsx";
import { IntervalStepper } from "../components/IntervalStepper.tsx";
import { TimeField } from "../components/TimeField.tsx";
import { colors, HIT } from "../ui/theme.ts";

const NAME_MAX = 20;

const clockOf = (hhmm: string) => formatClock(atTime(Date.now(), hhmm));

export default function EditAlarmSheet() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id?: string; name?: string; interval?: string }>();
  const { data, permission, requestPermission, create, edit, remove } = useAppData();
  const existing = data.alarms.find((a) => a.id === params.id);
  const d = data.defaults;

  const initial = useRef({
    name: existing?.name ?? params.name ?? "",
    intervalMin: existing?.intervalMin ?? (params.interval ? snapInterval(Number(params.interval)) : DEFAULT_SETTINGS.intervalMin),
    useDefault: existing ? existing.wake === null && existing.bed === null : true,
    wake: existing?.wake ?? d.wake,
    bed: existing?.bed ?? d.bed,
  }).current;

  const [name, setName] = useState(initial.name);
  const [intervalMin, setIntervalMin] = useState(initial.intervalMin);
  const [useDefault, setUseDefault] = useState(initial.useDefault);
  const [wake, setWake] = useState(initial.wake);
  const [bed, setBed] = useState(initial.bed);
  const [saving, setSaving] = useState(false);

  const dirty =
    name !== initial.name ||
    intervalMin !== initial.intervalMin ||
    useDefault !== initial.useDefault ||
    wake !== initial.wake ||
    bed !== initial.bed;
  const sameTimes = !useDefault && wake === bed;
  const canSave = name.trim() !== "" && !sameTimes && !saving;

  // [취소]와 아래로 쓸어내리기 모두 여기서 묻는다. 저장·삭제로 닫을 때는 allowLeave로 묻지 않고 닫는다.
  const allowLeave = usePreventRemove(dirty, ({ repeat }) => {
    Alert.alert("변경 사항을 버릴까요?", undefined, [
      { text: "계속 편집", style: "cancel" },
      { text: "버리기", style: "destructive", onPress: repeat },
    ]);
  });

  const save = async () => {
    if (!canSave) return;
    setSaving(true);
    const fields = {
      name: name.trim(),
      intervalMin,
      wake: useDefault ? null : wake,
      bed: useDefault ? null : bed,
    };
    if (existing) {
      await edit(existing.id, fields);
      allowLeave();
      router.back();
      return;
    }
    // 튜토리얼에서 "나중에"를 골랐다면 첫 알림을 저장할 때 한 번 더 묻는다.
    if (permission === "undetermined") await requestPermission();
    const id = await create(fields);
    allowLeave();
    router.back();
    if (id !== null) router.push({ pathname: "/alarm/[id]", params: { id, fresh: "1" } });
  };

  const confirmDelete = () => {
    if (!existing) return;
    Alert.alert("이 알림과 기록을 모두 지울까요?", undefined, [
      { text: "취소", style: "cancel" },
      {
        text: "알림 삭제",
        style: "destructive",
        onPress: () =>
          void remove(existing.id).then(() => {
            allowLeave();
            router.dismissAll();
          }),
      },
    ]);
  };

  // 헤더와 ScrollView를 감싸지 않고 시트에 바로 둔다. react-native-screens가 이 구조일 때만
  // ScrollView를 "시트 높이 − 헤더"로 맞춰 주고, 감싸면 헤더가 가려진다.
  return (
    <>
      <SheetHeader
        title={existing ? "알림 편집" : "새 알림"}
        onCancel={() => router.back()}
        onSave={() => void save()}
        saveDisabled={!canSave}
      />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <View style={styles.group}>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="이름 (예: 물 마시기)"
            placeholderTextColor={colors.gray}
            maxLength={NAME_MAX}
            autoFocus={!existing && initial.name === ""}
            returnKeyType="done"
            style={styles.input}
            accessibilityLabel="이름"
          />
          <View style={styles.sep} />
          <IntervalStepper value={intervalMin} onChange={setIntervalMin} />
        </View>

        <Text style={styles.groupTitle}>이 알림의 기상·취침</Text>
        <View style={styles.group}>
          <View style={styles.switchRow}>
            <View style={styles.flex}>
              <Text style={styles.label}>기본 시각 사용</Text>
              {useDefault && (
                <Text style={styles.hint}>
                  기상 {clockOf(d.wake)} · 취침 {clockOf(d.bed)}
                </Text>
              )}
            </View>
            <Switch value={useDefault} onValueChange={setUseDefault} accessibilityLabel="기본 시각 사용" />
          </View>
          {!useDefault && (
            <>
              <View style={styles.sep} />
              <TimeField label="기상" value={wake} onChange={setWake} />
              <View style={styles.sep} />
              <TimeField label="취침" value={bed} onChange={setBed} />
            </>
          )}
        </View>
        {sameTimes && <Text style={styles.warn}>기상과 취침 시각이 같아요. 다르게 골라 주세요.</Text>}

        {existing && (
          <Pressable onPress={confirmDelete} style={[styles.group, styles.deleteBtn]} accessibilityRole="button">
            <Text style={styles.deleteText}>알림 삭제</Text>
          </Pressable>
        )}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  body: { paddingBottom: 40 },
  group: { backgroundColor: colors.card, borderRadius: 12, marginHorizontal: 16, overflow: "hidden" },
  groupTitle: { fontSize: 13, color: colors.gray, marginTop: 24, marginBottom: 6, marginHorizontal: 32 },
  input: { fontSize: 17, color: colors.text, paddingHorizontal: 16, minHeight: HIT + 8 },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: colors.line, marginLeft: 16 },
  switchRow: { flexDirection: "row", alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, minHeight: HIT + 8 },
  flex: { flex: 1 },
  label: { fontSize: 17, color: colors.text },
  hint: { fontSize: 13, color: colors.gray, marginTop: 2 },
  warn: { fontSize: 13, color: colors.text, marginTop: 8, marginHorizontal: 32 },
  deleteBtn: { marginTop: 32, minHeight: HIT + 8, alignItems: "center", justifyContent: "center" },
  deleteText: { fontSize: 17, color: colors.text },
});
