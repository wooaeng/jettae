import test from "node:test";
import assert from "node:assert/strict";
import {
  nextAlarm,
  effectiveAlarm,
  formatGap,
  formatRemaining,
  clampInterval,
  DEFAULT_SETTINGS,
} from "./schedule.ts";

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
