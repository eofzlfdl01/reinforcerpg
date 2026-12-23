// 구글 로그인 (Firebase 공식 도구). 로그인할 때만 불러와서 게임 시작이 느려지지 않는다.
// 비밀번호는 구글 창에서만 넣고 게임은 볼 수 없다. 앱(Capacitor)은 구글이 이 창을 막아서 따로 만들어야 함 — 출시 준비 때.

import type { Auth } from 'firebase/auth';
import { FIREBASE } from '../data/online';

export interface CloudUser {
  uid: string;
  /** 내 화면에만 보여 주는 이름 (메일) */
  label: string;
}

export interface CloudAuth {
  /** 전에 로그인해 둔 사람 (없으면 null) */
  current(): Promise<CloudUser | null>;
  login(): Promise<CloudUser>;
  logout(): Promise<void>;
  token(): Promise<string>;
}

let loading: Promise<{ auth: Auth; lib: typeof import('firebase/auth') }> | null = null;

function load() {
  loading ??= (async () => {
    const [{ initializeApp }, lib] = await Promise.all([import('firebase/app'), import('firebase/auth')]);
    const auth = lib.initializeAuth(initializeApp(FIREBASE), {
      persistence: [lib.indexedDBLocalPersistence, lib.browserLocalPersistence],
      popupRedirectResolver: lib.browserPopupRedirectResolver,
    });
    auth.languageCode = 'ko';
    return { auth, lib };
  })().catch((e) => {
    loading = null; // 다음에 다시
    throw e;
  });
  return loading;
}

const toUser = (u: { uid: string; email: string | null; displayName: string | null }): CloudUser => ({ uid: u.uid, label: u.email ?? u.displayName ?? '구글 계정' });

export const googleAuth: CloudAuth = {
  async current() {
    const { auth } = await load();
    await auth.authStateReady();
    return auth.currentUser ? toUser(auth.currentUser) : null;
  },
  async login() {
    const { auth, lib } = await load();
    const p = new lib.GoogleAuthProvider();
    p.setCustomParameters({ prompt: 'select_account' });
    return toUser((await lib.signInWithPopup(auth, p)).user);
  },
  async logout() {
    const { auth, lib } = await load();
    await lib.signOut(auth);
  },
  async token() {
    const { auth } = await load();
    if (!auth.currentUser) throw new Error('로그인 안 됨');
    return auth.currentUser.getIdToken();
  },
};

/** 로그인 버튼을 누르는 순간 창이 바로 뜨게 미리 불러 둠 (늦으면 브라우저가 창을 막음) */
export const warmLogin = (): void => void load().catch(() => undefined);

/** 카톡·네이버·인스타 안에서 연 화면은 구글이 로그인을 막음 */
export const inAppBrowser = (ua = navigator.userAgent): boolean => /KAKAOTALK|NAVER\(|Instagram|FBAN|FBAV|Line\//i.test(ua);

/** 로그인 실패 이유를 쉬운 말로. 그냥 닫은 거면 빈 글자 */
export function loginError(e: unknown): string {
  const code = (e as { code?: string })?.code ?? '';
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return '';
  if (code === 'auth/popup-blocked') return '브라우저가 로그인 창을 막았어요. 팝업을 허용하고 다시 눌러 주세요.';
  if (code === 'auth/network-request-failed' || !navigator.onLine) return '인터넷 연결을 확인해 주세요.';
  return `로그인하지 못했어요. 잠시 뒤 다시 해 주세요. ${code ? `(${code})` : ''}`;
}
