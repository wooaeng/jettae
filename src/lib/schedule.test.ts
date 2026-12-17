import test from "node:test";
import assert from "node:assert/strict";
import {
  nextAlarm,
  effectiveAlarm,
  formatGap,
  formatRemaining,
  clampInterval,
  snapInterval,
  resolveRule,
  morningReminder,
  planAlarm,
  DEFAULT_SETTINGS,
  clampToAwake,
  pastAt,
  pastIsYesterday,
  upcomingAt,
  toHHMM,
  alarmStatus,
  todayLog,
  formatCountdown,
  formatRemainingMin,
  formatDayClock,
  firstAlarmWhen,
} from "./schedule.ts";
import type { Alarm, Defaults } from "./schedule.ts";

const S = DEFAULT_SETTINGS; // 2시간, 07:00, 22:30
const at = (d: number, h: number, m: number) => new Date(2026, 10, d, h, m).getTime();

test("일반: 10:10 → 12:10", () => {
  assert.deepEqual(nextAlarm(at(6, 10, 10), S), { at: at(6, 12, 10), reason: "normal" });
});

test("간격이 취침 시각을 넘으면 취침 시각에 마지막 알림", () => {
  assert.deepEqual(nextAlarm(at(6, 20, 50), S), { at: at(6, 22, 30), reason: "bed" });
});

test("취침 이후 기록은 다음 날 기상 시각", () => {
  assert.deepEqual(nextAlarm(at(6, 22, 40), S), { at: at(7, 7, 0), reason: "wake" });
});

test("새벽 기록은 같은 날 기상 시각", () => {
  assert.deepEqual(nextAlarm(at(7, 2, 0), S), { at: at(7, 7, 0), reason: "wake" });
});

test("취침 시각 정각에 도착하는 알림은 그대로", () => {
  assert.deepEqual(nextAlarm(at(6, 20, 30), S), { at: at(6, 22, 30), reason: "normal" });
});

test("기록이 없으면 null", () => {
  assert.equal(effectiveAlarm([], S, null), null);
});

test("가장 최근 기록을 기준으로 삼는다", () => {
  const r = effectiveAlarm([at(6, 8, 0), at(6, 10, 10), at(6, 9, 0)], S, null);
  assert.equal(r?.last, at(6, 10, 10));
  assert.equal(r?.at, at(6, 12, 10));
});

test("미루기는 원래 알림보다 늦을 때만 적용", () => {
  const log = [at(6, 10, 10)];
  assert.equal(effectiveAlarm(log, S, at(6, 12, 20))?.reason, "snooze");
  assert.equal(effectiveAlarm(log, S, at(6, 11, 0))?.reason, "normal");
});

test("표시 형식", () => {
  assert.equal(formatGap(125 * 60_000), "2시간 5분");
  assert.equal(formatGap(45 * 60_000), "45분");
  assert.equal(formatGap(120 * 60_000), "2시간");
  assert.equal(formatRemaining(85 * 60_000), "1시간 25분");
  assert.equal(formatRemaining(24 * 60_000 + 10_000), "24분 10초");
  assert.equal(formatRemaining(9_000), "9초");
});

test("간격은 30분~6시간으로 제한", () => {
  assert.equal(clampInterval(10), 30);
  assert.equal(clampInterval(500), 360);
  assert.equal(clampInterval(90), 90);
});

test("간격은 30분~6시간, 15분 단위로 맞춘다", () => {
  assert.equal(snapInterval(10), 30);
  assert.equal(snapInterval(500), 360);
  assert.equal(snapInterval(97), 90);
  assert.equal(snapInterval(98), 105);
});

// 알림 여러 개

const D: Defaults = { wake: "07:00", bed: "22:30" };
const alarm = (log: number[], extra: Partial<Alarm> = {}): Alarm => ({
  id: "a1",
  name: "물 마시기",
  intervalMin: 120,
  wake: null,
  bed: null,
  log,
  snoozeUntil: null,
  firstAt: null,
  ...extra,
});

test("알림별 기상·취침이 없으면 기본값을 쓴다", () => {
  assert.deepEqual(resolveRule(alarm([]), D), { intervalMin: 120, wake: "07:00", bed: "22:30" });
  assert.deepEqual(resolveRule(alarm([], { wake: "06:00", bed: "21:00", intervalMin: 90 }), D), {
    intervalMin: 90,
    wake: "06:00",
    bed: "21:00",
  });
});

const plan = (log: number[], extra: Partial<Alarm> = {}) => planAlarm(alarm(log, extra), D);

test("계획: 10:10 기록 → 12:10, 아침 안내 다음 날 07:00", () => {
  assert.deepEqual(plan([at(6, 10, 10)]), { nextAt: at(6, 12, 10), morningAt: at(7, 7, 0) });
});

test("계획: 20:50 기록 → 22:30, 아침 안내 다음 날 07:00", () => {
  assert.deepEqual(plan([at(6, 20, 50)]), { nextAt: at(6, 22, 30), morningAt: at(7, 7, 0) });
});

test("계획: 22:40 기록 → 다음 날 07:00, 아침 안내 이틀 뒤 07:00", () => {
  assert.deepEqual(plan([at(6, 22, 40)]), { nextAt: at(7, 7, 0), morningAt: at(8, 7, 0) });
});

test("계획: 새벽 02:00 기록 → 같은 날 07:00, 아침 안내 다음 날 07:00", () => {
  assert.deepEqual(plan([at(7, 2, 0)]), { nextAt: at(7, 7, 0), morningAt: at(8, 7, 0) });
});

test("계획: 22:25에 10분 뒤 다시 → 22:35, 아침 안내 다음 날 07:00", () => {
  assert.deepEqual(plan([at(6, 20, 50)], { snoozeUntil: at(6, 22, 35) }), {
    nextAt: at(6, 22, 35),
    morningAt: at(7, 7, 0),
  });
});

test("계획: 알림별 기상 06:00·취침 21:00, 20:00 기록 → 21:00, 아침 안내 다음 날 06:00", () => {
  assert.deepEqual(plan([at(6, 20, 0)], { wake: "06:00", bed: "21:00" }), {
    nextAt: at(6, 21, 0),
    morningAt: at(7, 6, 0),
  });
});

test("계획: 기록이 없으면 null", () => {
  assert.equal(plan([]), null);
});

test("아침 안내는 다음 알림 이후 처음 오는 기상 시각", () => {
  const S = DEFAULT_SETTINGS;
  assert.equal(morningReminder(at(6, 12, 10), S), at(7, 7, 0));
  assert.equal(morningReminder(at(7, 7, 0), S), at(8, 7, 0));
});

// 밤샘 설정: 기상 22:00, 취침 06:00, 간격 2시간

const N = { intervalMin: 120, wake: "22:00", bed: "06:00" };
const nightPlan = (log: number[]) => planAlarm(alarm(log, { wake: N.wake, bed: N.bed }), D);

test("밤샘: 23:00 기록 → 다음 날 01:00", () => {
  assert.deepEqual(nextAlarm(at(6, 23, 0), N), { at: at(7, 1, 0), reason: "normal" });
  assert.deepEqual(nightPlan([at(6, 23, 0)]), { nextAt: at(7, 1, 0), morningAt: at(7, 22, 0) });
});

test("밤샘: 새벽 03:00 기록(전날 22:00에 시작한 구간) → 05:00", () => {
  assert.deepEqual(nextAlarm(at(7, 3, 0), N), { at: at(7, 5, 0), reason: "normal" });
  assert.deepEqual(nightPlan([at(7, 3, 0)]), { nextAt: at(7, 5, 0), morningAt: at(7, 22, 0) });
});

test("밤샘: 05:00 기록 → 06:00 취침 전 마지막 알림", () => {
  assert.deepEqual(nextAlarm(at(7, 5, 0), N), { at: at(7, 6, 0), reason: "bed" });
  assert.deepEqual(nightPlan([at(7, 5, 0)]), { nextAt: at(7, 6, 0), morningAt: at(7, 22, 0) });
});

test("밤샘: 06:30 기록 → 같은 날 22:00", () => {
  assert.deepEqual(nextAlarm(at(7, 6, 30), N), { at: at(7, 22, 0), reason: "wake" });
  assert.deepEqual(nightPlan([at(7, 6, 30)]), { nextAt: at(7, 22, 0), morningAt: at(8, 22, 0) });
});

test("밤샘: 낮 15:00 기록 → 같은 날 22:00", () => {
  assert.deepEqual(nextAlarm(at(7, 15, 0), N), { at: at(7, 22, 0), reason: "wake" });
  assert.deepEqual(nightPlan([at(7, 15, 0)]), { nextAt: at(7, 22, 0), morningAt: at(8, 22, 0) });
});

test("밤샘: 21:00 기록 → 같은 날 23:00", () => {
  assert.deepEqual(nextAlarm(at(7, 21, 0), N), { at: at(7, 23, 0), reason: "normal" });
  assert.deepEqual(nightPlan([at(7, 21, 0)]), { nextAt: at(7, 23, 0), morningAt: at(8, 22, 0) });
});

// 기록 없이 정한 첫 알림 시각

test("첫 알림 시각: 기록이 없으면 그 시각에 울리고, 아침 안내는 그 뒤 첫 기상 시각", () => {
  assert.deepEqual(plan([], { firstAt: at(6, 15, 0) }), { nextAt: at(6, 15, 0), morningAt: at(7, 7, 0) });
});

test("첫 알림 시각: 미루면 미룬 시각", () => {
  assert.deepEqual(plan([], { firstAt: at(6, 15, 0), snoozeUntil: at(6, 15, 10) }), {
    nextAt: at(6, 15, 10),
    morningAt: at(7, 7, 0),
  });
});

test("첫 알림 시각: 기록이 생기면 기록 기준으로 돌아간다", () => {
  assert.deepEqual(plan([at(6, 10, 10)], { firstAt: at(6, 15, 0) }), { nextAt: at(6, 12, 10), morningAt: at(7, 7, 0) });
});

test("첫 알림 시각은 깨어 있는 구간 밖이면 다음 기상 시각으로 맞춘다", () => {
  assert.equal(clampToAwake(at(6, 15, 0), S), at(6, 15, 0));
  assert.equal(clampToAwake(at(6, 23, 0), S), at(7, 7, 0));
  assert.equal(clampToAwake(at(7, 5, 0), S), at(7, 7, 0));
  assert.equal(clampToAwake(at(7, 3, 0), N), at(7, 3, 0));
  assert.equal(clampToAwake(at(7, 12, 0), N), at(7, 22, 0));
});

// 시각 고르기

test("마친 시각: 지금보다 늦은 시각을 고르면 어제", () => {
  const now = at(6, 14, 0);
  assert.equal(pastAt("13:50", now), at(6, 13, 50));
  assert.equal(pastAt("14:00", now), at(6, 14, 0));
  assert.equal(pastAt("22:30", now), at(5, 22, 30));
});

test("마친 시각: 지금보다 늦은 시각만 어제로 확인을 받는다", () => {
  const now = at(6, 14, 0);
  assert.equal(pastIsYesterday("13:50", now), false);
  assert.equal(pastIsYesterday("14:00", now), false);
  assert.equal(pastIsYesterday("14:01", now), true);
  assert.equal(pastIsYesterday("22:30", now), true);
});

test("첫 알림 시각: 지금보다 이른 시각을 고르면 내일", () => {
  const now = at(6, 14, 0);
  assert.equal(upcomingAt("15:00", now), at(6, 15, 0));
  assert.equal(upcomingAt("09:00", now), at(7, 9, 0));
  assert.equal(upcomingAt("14:00", now), at(7, 14, 0));
});

test("HH:MM으로 바꾸기", () => {
  assert.equal(toHHMM(at(6, 7, 5)), "07:05");
});

// 화면에 보여 줄 상태

const status = (log: number[], now: number, extra: Partial<Alarm> = {}) => alarmStatus(alarm(log, extra), D, now);

test("상태: 기록 없음", () => {
  assert.deepEqual(status([], at(6, 10, 0)), { kind: "empty" });
});

test("상태: 정상", () => {
  assert.deepEqual(status([at(6, 10, 10)], at(6, 11, 0)), {
    kind: "normal",
    nextAt: at(6, 12, 10),
    last: at(6, 10, 10),
  });
});

test("상태: 첫 알림 시각만 있음", () => {
  assert.deepEqual(status([], at(6, 11, 0), { firstAt: at(6, 15, 0) }), {
    kind: "first",
    nextAt: at(6, 15, 0),
    last: null,
  });
});

test("상태: 취침 전 마지막, 취침 이후, 미룸", () => {
  assert.equal(status([at(6, 20, 50)], at(6, 21, 0)).kind, "bed");
  assert.equal(status([at(6, 22, 40)], at(6, 22, 45)).kind, "wake");
  assert.equal(status([at(6, 10, 10)], at(6, 12, 15), { snoozeUntil: at(6, 12, 25) }).kind, "snooze");
});

test("상태: 예정 시각 지남", () => {
  assert.deepEqual(status([at(6, 10, 10)], at(6, 12, 35)), {
    kind: "overdue",
    nextAt: at(6, 12, 10),
    last: at(6, 10, 10),
  });
});

test("상태: 다음 날 아침(전날 놓침)", () => {
  assert.deepEqual(status([at(6, 20, 50)], at(7, 7, 30)), {
    kind: "missed",
    nextAt: at(6, 22, 30),
    last: at(6, 20, 50),
  });
});

// 오늘 기록

test("오늘 기록은 최신이 위, 첫 기록은 어제 마지막과의 간격", () => {
  const log = [at(5, 21, 0), at(6, 8, 0), at(6, 9, 52)];
  assert.deepEqual(todayLog(log, at(6, 12, 0)), [
    { at: at(6, 9, 52), gapMs: 112 * 60_000 },
    { at: at(6, 8, 0), gapMs: 11 * 3_600_000 },
  ]);
  assert.deepEqual(todayLog([at(6, 8, 0)], at(6, 12, 0)), [{ at: at(6, 8, 0), gapMs: null }]);
});

test("남은 시간 숫자", () => {
  assert.equal(formatCountdown(102 * 60_000 + 10_000), "1:42:10");
  assert.equal(formatCountdown(38 * 60_000), "38:00");
  assert.equal(formatCountdown(9 * 60_000 + 12_000), "09:12");
  assert.equal(formatCountdown(-(25 * 60_000 + 3_000)), "+25:03");
});

test("목록 남은 시간은 분 단위", () => {
  assert.equal(formatRemainingMin(72 * 60_000), "1시간 12분");
  assert.equal(formatRemainingMin(8 * 60_000 + 30_000), "9분");
  assert.equal(formatRemainingMin(20_000), "1분");
});

test("날짜가 다르면 내일·어젯밤을 붙인다", () => {
  const now = at(6, 21, 0);
  assert.equal(formatDayClock(at(6, 22, 30), now), "오후 10:30");
  assert.equal(formatDayClock(at(7, 7, 0), now), "내일 오전 7:00");
  assert.equal(formatDayClock(at(5, 22, 30), now), "어젯밤 오후 10:30");
  assert.equal(formatDayClock(at(5, 9, 0), now), "어제 오전 9:00");
});

test("지금 첫 기록을 남기면 울릴 때: 깨어 있는 시간이면 간격 뒤", () => {
  assert.equal(firstAlarmWhen(at(6, 10, 0), { ...S, intervalMin: 30 }), "30분 뒤에");
});

test("지금 첫 기록을 남기면 울릴 때: 새벽이면 기상 시각", () => {
  assert.equal(firstAlarmWhen(at(7, 0, 59), { ...S, intervalMin: 30 }), "오전 7:00에");
});

test("지금 첫 기록을 남기면 울릴 때: 취침 이후면 내일 기상 시각", () => {
  assert.equal(firstAlarmWhen(at(6, 23, 0), { ...S, intervalMin: 30 }), "내일 오전 7:00에");
});

test("지금 첫 기록을 남기면 울릴 때: 간격이 취침을 넘으면 취침 시각", () => {
  assert.equal(firstAlarmWhen(at(6, 22, 10), { ...S, intervalMin: 30 }), "오후 10:30에");
});
