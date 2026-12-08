import test from "node:test";
import assert from "node:assert/strict";
import { sanitize, newAlarmId, EMPTY_DATA } from "./data.ts";
import { MAX_ALARMS } from "./schedule.ts";

const ok = { id: "a1", name: "물 마시기", intervalMin: 120, wake: null, bed: null, log: [], snoozeUntil: null };

test("깨진 값은 빈 데이터", () => {
  assert.deepEqual(sanitize(null), EMPTY_DATA);
  assert.deepEqual(sanitize("x"), EMPTY_DATA);
  assert.deepEqual(sanitize({ alarms: "x" }), EMPTY_DATA);
});

test("id가 없거나 영문·숫자가 아니거나 겹치면 버린다", () => {
  const r = sanitize({ alarms: [ok, { ...ok }, { ...ok, id: "" }, { ...ok, id: "a-2" }, { ...ok, id: "b2" }] });
  assert.deepEqual(r.alarms.map((a) => a.id), ["a1", "b2"]);
});

test("이름이 비면 \"알림\", 간격은 15분 단위로", () => {
  const [a] = sanitize({ alarms: [{ ...ok, name: "  ", intervalMin: 98 }] }).alarms;
  assert.equal(a.name, "알림");
  assert.equal(a.intervalMin, 105);
});

test("기상·취침은 HH:MM이 아니면 null, 밤샘 설정은 그대로", () => {
  const [a, b] = sanitize({
    alarms: [
      { ...ok, wake: "7:00", bed: "25:00" },
      { ...ok, id: "b", wake: "22:00", bed: "06:00" },
    ],
  }).alarms;
  assert.equal(a.wake, null);
  assert.equal(a.bed, null);
  assert.equal(b.wake, "22:00");
  assert.equal(b.bed, "06:00");
});

test("기상과 취침이 같으면 기본값으로 되돌린다", () => {
  const r = sanitize({ defaults: { wake: "07:00", bed: "07:00" }, alarms: [{ ...ok, wake: "09:00", bed: "09:00" }] });
  assert.deepEqual(r.defaults, { wake: "07:00", bed: "22:30" });
  assert.equal(r.alarms[0].wake, null);
  assert.equal(r.alarms[0].bed, null);
});

test("기록은 숫자만 오름차순, 미루기는 숫자가 아니면 null", () => {
  const [a] = sanitize({ alarms: [{ ...ok, log: [3, "x", 1, null, 2], snoozeUntil: "x" }] }).alarms;
  assert.deepEqual(a.log, [1, 2, 3]);
  assert.equal(a.snoozeUntil, null);
});

test("알림은 최대 20개까지만 남긴다", () => {
  const many = Array.from({ length: 25 }, (_, i) => ({ ...ok, id: `a${i}` }));
  assert.equal(sanitize({ alarms: many }).alarms.length, MAX_ALARMS);
});

test("새 알림 id는 영문·숫자만", () => {
  assert.match(newAlarmId(), /^[a-z0-9]+$/);
  assert.notEqual(newAlarmId(), newAlarmId());
});
