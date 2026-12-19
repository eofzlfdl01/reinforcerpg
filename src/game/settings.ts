// 설정 (설계서 Phase 7: 사운드·진동). 이 기기에만 저장된다.

export interface GameSettings {
  /** 효과음 크기 0~1 */
  sfx: number;
  /** 배경음악 크기 0~1 (0 = 끔) */
  music: number;
  /** 진동 (맞았을 때·강타·보스) */
  vibration: boolean;
  /** 화면 흔들림 */
  shake: boolean;
  /** 그래픽: high = 기본, low = 가벼움 (어둠 해상도↓, 파티클·안개↓) */
  quality: 'high' | 'low';
  showFps: boolean;
  /** 드랍 필터: 이 등급 이하 아이템은 바닥에 떨어지지 않는다 ('none' = 모두 보임) */
  lootHide: 'none' | 'normal' | 'rare';
  /** 자동 물약: 체력·마나가 일정 비율 아래로 떨어지면 알아서 마신다 (기준은 data/potions.ts) */
  autoPotion: boolean;
  /** 배터리 절약 (유저: 폰 발열): 화면을 1초에 30번만 그림 */
  saver: boolean;
}

const KEY = 'darkreinforce_settings';

const DEFAULTS: GameSettings = { sfx: 1, music: 0.8, vibration: true, shake: true, quality: 'high', showFps: true, lootHide: 'none', autoPotion: true, saver: false };

function load(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
    // 예전 음악 끄기 설정 이어받기
    if (localStorage.getItem('darkreinforce_music') === 'off') return { ...DEFAULTS, music: 0 };
  } catch {
    /* 저장소 못 씀 */
  }
  return { ...DEFAULTS };
}

export const Settings: GameSettings = load();

const listeners: (() => void)[] = [];

export function onSettingsChange(fn: () => void): void {
  listeners.push(fn);
}

export function saveSettings(): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(Settings));
  } catch {
    /* 저장소 못 씀 */
  }
  for (const fn of listeners) fn();
}

/** 진동 (지원하는 폰만) */
export function vibrate(ms: number | number[]): void {
  if (!Settings.vibration) return;
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* 미지원 */
  }
}
