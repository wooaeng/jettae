import { useWindowDimensions } from "react-native";

// iOS "더 큰 텍스트"(손쉬운 사용 크기)부터는 가로로 나란히 둔 줄이 좁아져 글자가 세로로 쌓이므로 위아래로 쌓는다.
const LARGE_FONT_SCALE = 1.35;

/** 기기 글자 크기가 손쉬운 사용 크기 이상인지. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale >= LARGE_FONT_SCALE;
}
