Pod::Spec.new do |s|
  s.name           = 'JettaeAlarm'
  s.version        = '0.1.0'
  s.summary        = '제때 알람(AlarmKit) 로컬 모듈'
  s.description    = '알람 화면의 완료 버튼을 앱이 꺼진 채로 처리하고 다음 알람을 바로 예약한다.'
  s.license        = { :type => 'MIT' }
  s.author         = 'jettae'
  s.homepage       = 'https://github.com/wooaeng/jettae'
  s.platforms      = { :ios => '26.1' }
  s.swift_version  = '5.9'
  s.source         = { :git => '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }

  s.source_files = "*.swift"
end
