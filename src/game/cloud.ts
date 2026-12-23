// 서버 저장을 게임에 연결 (규칙 core/cloudSync, 보내기 save/cloud)

import { CloudSync } from '../save/cloud';
import { firestoreApi } from '../save/cloudApi';
import { googleAuth } from '../save/cloudAuth';
import { Game } from './state';

const mem = {
  getItem(k: string): string | null {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem(k: string, v: string): void {
    try {
      localStorage.setItem(k, v);
    } catch {
      /* 저장 공간 없음: 다음에 다시 비교 */
    }
  },
  removeItem(k: string): void {
    try {
      localStorage.removeItem(k);
    } catch {
      /* 없어도 됨 */
    }
  },
};

export const Cloud = new CloudSync(
  firestoreApi,
  googleAuth,
  {
    get: () => Game.save,
    replace: (s) => Game.replace(s),
    before: () => Game.beforeSave?.(),
  },
  mem,
);
Game.onPersist = () => Cloud.onPersist();

/** 폰 앱에서는 아직 로그인을 못 함 (구글이 앱 속 로그인 창을 막음). 출시 준비 때 앱 전용 로그인을 붙이고 이 줄을 없앤다 */
export const CAN_LOGIN = !(window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.();

/** 지금 서버 저장이 어떤지 한 줄로 */
export function cloudStatus(): string {
  switch (Cloud.state) {
    case 'guest':
      return '게스트로 하는 중 (이 기기에만 저장돼요)';
    case 'offline':
      return '인터넷이 안 돼서 이 기기에만 저장 중이에요';
    case 'expired':
      return '다시 로그인해야 서버에 저장돼요';
    case 'conflict':
      return '다른 기기에서도 진행했어요. 게임을 껐다 켜 주세요';
    case 'newer':
      return '게임이 옛 버전이에요. 껐다 켜 주세요';
    case 'ok': {
      const m = Math.floor((Date.now() - Cloud.syncedAt) / 60000);
      return `서버 저장: ${m < 1 ? '방금' : m < 60 ? `${m}분 전` : `${Math.floor(m / 60)}시간 전`}`;
    }
  }
}
