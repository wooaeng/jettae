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
