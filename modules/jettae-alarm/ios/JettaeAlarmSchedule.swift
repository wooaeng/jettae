import Foundation

// src/lib/schedule.ts의 nextAlarm을 그대로 옮긴 것. 알람 화면의 [완료]가 앱이 꺼진 채로 눌릴 때
// JS 없이 다음 알람 시각을 정해야 해서 따로 둔다. 규칙을 바꾸면 양쪽을 함께 고친다.

struct AlarmRule {
    let intervalMin: Int
    let wake: String // "HH:MM"
    let bed: String // "HH:MM". 기상보다 이르거나 같으면 다음 날 취침(밤샘 설정)
}

struct NextAlarmResult: Equatable {
    let at: Double // epoch ms
    let reason: String // "normal" | "bed" | "wake"
}

private func date(_ ms: Double) -> Date { Date(timeIntervalSince1970: ms / 1000) }

/// base와 같은 날(dayOffset만큼 이동)의 hh:mm을 밀리초로 돌려준다.
func atTime(_ baseMs: Double, _ hhmm: String, dayOffset: Int = 0, calendar: Calendar = .current) -> Double {
    let parts = hhmm.split(separator: ":").compactMap { Int($0) }
    let h = parts.count > 0 ? parts[0] : 0
    let m = parts.count > 1 ? parts[1] : 0
    let day = calendar.date(byAdding: .day, value: dayOffset, to: date(baseMs)) ?? date(baseMs)
    let t = calendar.date(bySettingHour: h, minute: m, second: 0, of: day) ?? day
    return (t.timeIntervalSince1970 * 1000).rounded()
}

/// 마지막 기록 + 간격을 깨어 있는 구간 안으로 맞춘 다음 알람 시각.
func nextAlarmAt(lastMs: Double, rule s: AlarmRule, calendar: Calendar = .current) -> NextAlarmResult {
    let overnight = s.bed <= s.wake
    func window(_ dayOffset: Int) -> (start: Double, end: Double) {
        (
            atTime(lastMs, s.wake, dayOffset: dayOffset, calendar: calendar),
            atTime(lastMs, s.bed, dayOffset: dayOffset + (overnight ? 1 : 0), calendar: calendar)
        )
    }
    // 전날 시작해 오늘 끝나는 밤샘 구간도 후보에 넣는다.
    let w = [-1, 0, 1].map(window).first { $0.end > lastMs } ?? window(0)
    let t = lastMs + Double(s.intervalMin) * 60_000
    if t < w.start { return NextAlarmResult(at: w.start, reason: "wake") }
    if t > w.end { return NextAlarmResult(at: w.end, reason: "bed") }
    return NextAlarmResult(at: t, reason: "normal")
}
