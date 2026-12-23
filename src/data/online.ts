// 서버(Firebase) 연결 정보. 웹 앱 설정값은 공개돼도 되는 값이고, 남의 저장을 막는 일은 보안 규칙(firestore.rules)이 한다.
// 유저가 만든 프로젝트. 저장소 위치 = 서울 (asia-northeast3), 로그인 = 구글.

export const FIREBASE = {
  apiKey: 'AIzaSyAYBeodOHiD6uw3SivJn_GXFeibfeUT9bk',
  authDomain: 'game-88ce2.firebaseapp.com',
  projectId: 'game-88ce2',
  appId: '1:705103507090:web:68ef499a202b1178fa004b',
};

/** 서버 저장을 언제 하는지 (유저 결정: 서버는 되도록 적게) */
export const CLOUD = {
  /** 계속 켜 두면 이만큼마다 (초) */
  every: 30 * 60,
  /** 다른 앱으로 나갈 때: 지난 서버 저장에서 이만큼 지났을 때만 (초) — 자주 들락거려도 횟수를 아낌 */
  hideGap: 20,
  /** 이 강화 단계(시도 전)부터 결과를 바로 서버에. 6 = +7 도전부터 */
  enhanceFrom: 6,
  /** 켤 때 서버를 기다리는 최대 시간 / 한 번 보낼 때 최대 시간 (초). 넘으면 이 기기 저장으로 그냥 시작 */
  startWait: 6,
  timeout: 12,
};
