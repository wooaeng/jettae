// schedule.test.ts의 nextAlarm 사례를 같은 입력·기대값으로 돌린다.
// 실행(modules/jettae-alarm에서): TZ=Asia/Seoul swiftc -o /tmp/nexttest ios/JettaeAlarmSchedule.swift test/main.swift && TZ=Asia/Seoul /tmp/nexttest
import Foundation

var failed = 0
var cal = Calendar(identifier: .gregorian)
cal.timeZone = TimeZone(identifier: "Asia/Seoul")!

func at(_ d: Int, _ h: Int, _ m: Int) -> Double {
    let c = DateComponents(calendar: cal, timeZone: cal.timeZone, year: 2026, month: 11, day: d, hour: h, minute: m)
    return (cal.date(from: c)!.timeIntervalSince1970 * 1000).rounded()
}

func check(_ name: String, _ last: Double, _ rule: AlarmRule, _ want: Double, _ reason: String) {
    let got = nextAlarmAt(lastMs: last, rule: rule, calendar: cal)
    if got == NextAlarmResult(at: want, reason: reason) {
        print("ok   \(name)")
    } else {
        failed += 1
        print("FAIL \(name): got \(got.at) \(got.reason), want \(want) \(reason)")
    }
}

let S = AlarmRule(intervalMin: 120, wake: "07:00", bed: "22:30")
check("일반: 10:10 → 12:10", at(6, 10, 10), S, at(6, 12, 10), "normal")
check("간격이 취침을 넘으면 취침 시각", at(6, 20, 50), S, at(6, 22, 30), "bed")
check("취침 이후 기록은 다음 날 기상", at(6, 22, 40), S, at(7, 7, 0), "wake")
check("새벽 기록은 같은 날 기상", at(7, 2, 0), S, at(7, 7, 0), "wake")
check("취침 정각에 도착하는 알림은 그대로", at(6, 20, 30), S, at(6, 22, 30), "normal")

let N = AlarmRule(intervalMin: 120, wake: "22:00", bed: "06:00")
check("밤샘: 23:00 → 다음 날 01:00", at(6, 23, 0), N, at(7, 1, 0), "normal")
check("밤샘: 새벽 03:00 → 05:00", at(7, 3, 0), N, at(7, 5, 0), "normal")
check("밤샘: 05:00 → 06:00 취침 전 마지막", at(7, 5, 0), N, at(7, 6, 0), "bed")
check("밤샘: 06:30 → 같은 날 22:00", at(7, 6, 30), N, at(7, 22, 0), "wake")
check("밤샘: 낮 15:00 → 같은 날 22:00", at(7, 15, 0), N, at(7, 22, 0), "wake")
check("밤샘: 21:00 → 같은 날 23:00", at(7, 21, 0), N, at(7, 23, 0), "normal")

if failed > 0 { print("\(failed)건 실패"); exit(1) }
print("모두 통과")
