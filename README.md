# 제때 (배뇨 간격 알림 앱)

마지막으로 화장실에 다녀온 시각을 기록하면, 그 시각 + 설정한 간격으로 다음 알림을 다시 잡아 주는 iOS 우선 앱입니다.
React Native + Expo(TypeScript)로 만들고, 기록과 설정은 기기 안에만 저장합니다(서버 없음).

## 지금 들어 있는 것

| 파일 | 내용 | 상태 |
| --- | --- | --- |
| `src/lib/schedule.ts` | 다음 알림 시각 계산(기상·취침 규칙, 미루기), 시간 표시 형식 | 테스트 10개 통과 |
| `src/lib/storage.ts` | 기록·설정 저장과 불러오기(AsyncStorage), 깨진 값 보정 | 타입 검사 통과, 기기 실행은 아직 |
| `src/lib/notifications.ts` | 알림 권한 요청, 다음 알림 한 건 예약·취소 | 타입 검사 통과, 실제 폰 테스트 필요 |
| `App.tsx` | Expo 기본 화면 | 화면은 UI/UX 기획 확정 후 구현 |

## 노트북에서 실행하기

```bash
npm install
npm test          # 계산 로직 테스트
npm run typecheck # 타입 검사
npx expo start    # QR 코드가 나오면 아이폰의 Expo Go 앱으로 스캔
```

Node.js 20 이상이 필요합니다. 아이폰에는 App Store에서 Expo Go를 설치하세요.

## 꼭 실제 폰에서 확인할 것

- 앱을 닫은 상태에서 예약한 시각에 알림이 울리는지
- 화면을 잠그거나 폰을 재부팅해도 울리는지
- 절전 모드·방해 금지 모드에서의 동작
- 알림 권한을 거부했을 때 앱이 멈추지 않는지

Expo Go에서는 일부 알림 동작이 제한될 수 있으니, 위 항목은 개발용 빌드(development build)로도 확인하세요.

## 참고

- 이 작업 환경에서는 `expo install`이 외부 호환성 서버에 접근하지 못해, 패키지 버전을 `expo/bundledNativeModules.json` 기준으로 직접 맞췄습니다. 노트북에서 `npx expo install --check`로 한 번 더 확인하면 안전합니다.
