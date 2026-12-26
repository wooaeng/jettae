import ExpoModulesCore
import AlarmKit
import ActivityKit
import AppIntents
import SwiftUI

// expo-alarm-kit 0.1.x(MIT)를 참고해 줄여 다시 쓴 모듈. 라이선스는 ../LICENSE-expo-alarm-kit.md.
// 알람 화면: 멈추기(앱을 연다) + 완료(앱을 열지 않고 그 시각을 적고 다음 알람을 바로 예약한다).

// 앱이 꺼진 채 intent만 도는 프로세스에서는 JS의 configure가 불리지 않아서 기본값을 박아 둔다.
private let defaultGroup = "group.com.wooaeng.jettae"
private let mapKey = "jettae-alarm-map" // 알림 key → AlarmKit UUID
private let pendingKey = "jettae-alarm-pending" // 앱이 아직 못 읽은 [완료]/[멈추기] 기록
private let errorKey = "jettae-alarm-last-error"

// MARK: - 앱 그룹 저장소

@available(iOS 26.0, *)
enum JettaeAlarmStore {
    static var group = defaultGroup
    private static let lock = NSLock()

    static var defaults: UserDefaults? { UserDefaults(suiteName: group) }

    static func uuid(for key: String) -> UUID? {
        let map = defaults?.dictionary(forKey: mapKey) as? [String: String] ?? [:]
        return map[key].flatMap(UUID.init(uuidString:))
    }

    static func setUUID(_ id: UUID?, for key: String) {
        lock.lock(); defer { lock.unlock() }
        var map = defaults?.dictionary(forKey: mapKey) as? [String: String] ?? [:]
        map[key] = id?.uuidString
        defaults?.set(map, forKey: mapKey)
    }

    static func allKeys() -> [String] {
        (defaults?.dictionary(forKey: mapKey) as? [String: String] ?? [:]).keys.sorted()
    }

    static func appendEvent(key: String, kind: String, at: Double) {
        lock.lock(); defer { lock.unlock() }
        var list = defaults?.array(forKey: pendingKey) as? [[String: Any]] ?? []
        list.append(["key": key, "kind": kind, "at": at])
        defaults?.set(list, forKey: pendingKey)
    }

    static func takeEvents() -> [[String: Any]] {
        lock.lock(); defer { lock.unlock() }
        let list = defaults?.array(forKey: pendingKey) as? [[String: Any]] ?? []
        defaults?.removeObject(forKey: pendingKey)
        return list
    }

    static func setError(_ message: String?) {
        if let message { defaults?.set(message, forKey: errorKey) } else { defaults?.removeObject(forKey: errorKey) }
    }

    static func lastError() -> String? { defaults?.string(forKey: errorKey) }
}

// MARK: - 예약

private struct Meta: AlarmMetadata {}

@available(iOS 26.0, *)
enum JettaeAlarmScheduler {
    /// 같은 key의 기존 알람은 취소하고 새로 건다.
    static func schedule(key: String, atMs: Double, title: String, rule: AlarmRule) async throws {
        if let old = JettaeAlarmStore.uuid(for: key) { try? AlarmManager.shared.cancel(id: old) }
        let id = UUID()

        let stop = AlarmButton(text: LocalizedStringResource(stringLiteral: "멈추기"), textColor: .white, systemImageName: "stop.circle")
        let done = AlarmButton(text: LocalizedStringResource(stringLiteral: "완료"), textColor: .white, systemImageName: "checkmark.circle")
        let alert = AlarmPresentation.Alert(
            title: LocalizedStringResource(stringLiteral: title),
            stopButton: stop,
            secondaryButton: done,
            secondaryButtonBehavior: .custom
        )
        let attributes = AlarmAttributes<Meta>(
            presentation: AlarmPresentation(alert: alert),
            metadata: Meta(),
            tintColor: .blue
        )
        let config = AlarmManager.AlarmConfiguration<Meta>(
            countdownDuration: nil,
            schedule: .fixed(Date(timeIntervalSince1970: atMs / 1000)),
            attributes: attributes,
            stopIntent: JettaeStopIntent(key: key),
            secondaryIntent: JettaeDoneIntent(key: key, intervalMin: rule.intervalMin, wake: rule.wake, bed: rule.bed, title: title),
            sound: .default
        )
        _ = try await AlarmManager.shared.schedule(id: id, configuration: config)
        JettaeAlarmStore.setUUID(id, for: key)
    }
}

// MARK: - 알람 화면 버튼 (둘 다 AlarmKit이 앱 프로세스에서 실행한다)

/// 멈추기: 기록만 쌓고 앱을 연다. 잠금화면이라 앱이 안 열리면 앱을 나중에 열 때 JS가 읽는다.
@available(iOS 26.0, *)
public struct JettaeStopIntent: LiveActivityIntent {
    public static var title: LocalizedStringResource = "알람 멈추기"
    public static var description = IntentDescription("알람을 멈추고 제때를 연다")
    public static var openAppWhenRun: Bool = true

    @Parameter(title: "key") public var key: String

    public init() {}
    public init(key: String) { self.key = key }

    public func perform() async throws -> some IntentResult {
        JettaeAlarmStore.appendEvent(key: key, kind: "stop", at: Date().timeIntervalSince1970 * 1000)
        return .result()
    }
}

/// 완료: 앱이 꺼져 있어도 지금 시각을 적고, 알람을 멈추고, 다음 알람을 바로 건다.
/// 여기서 건 알람은 임시다. 앱이 켜지면 JS가 schedule.ts 기준으로 다시 맞춘다.
@available(iOS 26.0, *)
public struct JettaeDoneIntent: LiveActivityIntent {
    public static var title: LocalizedStringResource = "완료"
    public static var description = IntentDescription("지금 시각으로 완료를 기록하고 다음 알람을 예약한다")
    public static var openAppWhenRun: Bool = false

    @Parameter(title: "key") public var key: String
    @Parameter(title: "intervalMin") public var intervalMin: Int
    @Parameter(title: "wake") public var wake: String
    @Parameter(title: "bed") public var bed: String
    @Parameter(title: "title") public var title: String

    public init() {}
    public init(key: String, intervalMin: Int, wake: String, bed: String, title: String) {
        self.key = key
        self.intervalMin = intervalMin
        self.wake = wake
        self.bed = bed
        self.title = title
    }

    public func perform() async throws -> some IntentResult {
        let now = (Date().timeIntervalSince1970 * 1000).rounded()
        JettaeAlarmStore.appendEvent(key: key, kind: "done", at: now)
        if let id = JettaeAlarmStore.uuid(for: key) { try? AlarmManager.shared.stop(id: id) }
        let rule = AlarmRule(intervalMin: intervalMin, wake: wake, bed: bed)
        let next = nextAlarmAt(lastMs: now, rule: rule)
        do {
            try await JettaeAlarmScheduler.schedule(key: key, atMs: next.at, title: title, rule: rule)
            JettaeAlarmStore.setError(nil)
        } catch {
            JettaeAlarmStore.setError("\(error)")
        }
        return .result()
    }
}

// MARK: - Expo 모듈

// definition() 안에 함수를 선언하면 모듈 정의 빌더가 반환값을 못 만들어 빌드가 실패한다.
@available(iOS 26.0, *)
private func authorizationName(_ s: AlarmManager.AuthorizationState) -> String {
    switch s {
    case .authorized: return "authorized"
    case .denied: return "denied"
    case .notDetermined: return "notDetermined"
    @unknown default: return "notDetermined"
    }
}


@available(iOS 26.0, *)
struct ScheduleOptions: Record {
    @Field var key: String
    @Field var epochSeconds: Double
    @Field var title: String
    @Field var intervalMin: Int
    @Field var wake: String
    @Field var bed: String
}

@available(iOS 26.0, *)
public class JettaeAlarmModule: Module {
    public func definition() -> ModuleDefinition {
        Name("JettaeAlarm")

        Function("configure") { (group: String) -> Bool in
            JettaeAlarmStore.group = group
            return JettaeAlarmStore.defaults != nil
        }

        // 권한 창을 띄우지 않고 지금 상태만 알려 준다.
        Function("getAuthorizationStatus") { () -> String in
            authorizationName(AlarmManager.shared.authorizationState)
        }

        AsyncFunction("requestAuthorization") { () -> String in
            let state = AlarmManager.shared.authorizationState
            if state == .authorized { return "authorized" }
            do { return authorizationName(try await AlarmManager.shared.requestAuthorization()) } catch { return "denied" }
        }

        AsyncFunction("scheduleAlarm") { (o: ScheduleOptions) async throws -> Bool in
            let rule = AlarmRule(intervalMin: o.intervalMin, wake: o.wake, bed: o.bed)
            do {
                try await JettaeAlarmScheduler.schedule(key: o.key, atMs: o.epochSeconds * 1000, title: o.title, rule: rule)
                return true
            } catch {
                JettaeAlarmStore.setError("\(error)")
                return false
            }
        }

        AsyncFunction("cancelAlarm") { (key: String) -> Bool in
            guard let id = JettaeAlarmStore.uuid(for: key) else { return true }
            try? AlarmManager.shared.cancel(id: id)
            JettaeAlarmStore.setUUID(nil, for: key)
            return true
        }

        Function("getAllKeys") { () -> [String] in JettaeAlarmStore.allKeys() }

        Function("takePendingEvents") { () -> [[String: Any]] in JettaeAlarmStore.takeEvents() }

        Function("getLastError") { () -> String? in JettaeAlarmStore.lastError() }
    }
}
