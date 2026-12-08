import test from "node:test";
import assert from "node:assert/strict";
import {
  sanitize,
  newAlarmId,
  recordDone,
  snoozeAlarm,
  EMPTY_DATA,
  addAlarm,
  updateAlarm,
  deleteAlarm,
  deleteRecord,
  undoDone,
  setFirstAt,
  setDefaults,
} from "./data.ts";
import { MAX_ALARMS } from "./schedule.ts";

const ok = { id: "a1", name: "물 마시기", intervalMin: 120, wake: null, bed: null, log: [], snoozeUntil: null, firstAt: null };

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

test("완료는 그 알림에만 기록하고 미루기를 지운다", () => {
  const data = sanitize({ alarms: [{ ...ok, log: [5], snoozeUntil: 9 }, { ...ok, id: "b" }] });
  const r = recordDone(data, "a1", 3);
  assert.deepEqual(r.alarms[0].log, [3, 5]);
  assert.equal(r.alarms[0].snoozeUntil, null);
  assert.deepEqual(r.alarms[1], data.alarms[1]);
});

test("미루기는 그 알림에만 적용, 없는 알림이면 그대로", () => {
  const data = sanitize({ alarms: [ok, { ...ok, id: "b" }] });
  assert.equal(snoozeAlarm(data, "b", 7).alarms[1].snoozeUntil, 7);
  assert.equal(snoozeAlarm(data, "b", 7).alarms[0].snoozeUntil, null);
  assert.deepEqual(recordDone(data, "zz", 1), data);
});

test("첫 알림 시각은 숫자가 아니면 null", () => {
  const [a, b] = sanitize({ alarms: [{ ...ok, firstAt: "x" }, { ...ok, id: "b", firstAt: 5 }] }).alarms;
  assert.equal(a.firstAt, null);
  assert.equal(b.firstAt, 5);
});

test("완료하면 첫 알림 시각을 지운다", () => {
  const data = sanitize({ alarms: [{ ...ok, firstAt: 9 }] });
  assert.equal(recordDone(data, "a1", 3).alarms[0].firstAt, null);
});

test("알림 추가는 끝에 붙이고 20개를 넘지 않는다", () => {
  const r = addAlarm(EMPTY_DATA, { ...ok });
  assert.deepEqual(r.alarms.map((a) => a.id), ["a1"]);
  const full = sanitize({ alarms: Array.from({ length: MAX_ALARMS }, (_, i) => ({ ...ok, id: `a${i}` })) });
  assert.equal(addAlarm(full, { ...ok, id: "z" }), full);
});

test("알림 편집은 이름·간격·기상·취침만 바꾼다", () => {
  const data = sanitize({ alarms: [{ ...ok, log: [1] }] });
  const r = updateAlarm(data, "a1", { name: "스트레칭", intervalMin: 60, wake: "06:00", bed: "21:00" });
  assert.deepEqual(r.alarms[0], { ...data.alarms[0], name: "스트레칭", intervalMin: 60, wake: "06:00", bed: "21:00" });
});

test("알림 삭제는 그 알림만", () => {
  const data = sanitize({ alarms: [ok, { ...ok, id: "b" }] });
  assert.deepEqual(deleteAlarm(data, "a1").alarms.map((a) => a.id), ["b"]);
});

test("기록 삭제는 그 시각 하나만", () => {
  const data = sanitize({ alarms: [{ ...ok, log: [1, 2, 2, 3] }] });
  assert.deepEqual(deleteRecord(data, "a1", 2).alarms[0].log, [1, 2, 3]);
});

test("되돌리기는 기록을 지우고 미루기·첫 알림 시각을 되살린다", () => {
  const before = sanitize({ alarms: [{ ...ok, log: [1], snoozeUntil: 9, firstAt: 4 }] }).alarms[0];
  const done = recordDone(sanitize({ alarms: [before] }), "a1", 5);
  const r = undoDone(done, "a1", 5, before);
  assert.deepEqual(r.alarms[0], before);
});

test("첫 알림 시각 정하기", () => {
  assert.equal(setFirstAt(sanitize({ alarms: [ok] }), "a1", 7).alarms[0].firstAt, 7);
});

test("기본 시각 바꾸기", () => {
  assert.deepEqual(setDefaults(EMPTY_DATA, { wake: "06:00", bed: "23:00" }).defaults, { wake: "06:00", bed: "23:00" });
});
