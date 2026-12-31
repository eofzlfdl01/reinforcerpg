// 설정 (설계서 Phase 7: 사운드·진동). 이 기기에만 저장된다.

import type { HideGrade } from '../core/inventory';
import type { PetPick } from '../core/petPick';
import type { PetId } from '../data/pets';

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
  /** 드랍 필터: 이 등급 이하 아이템은 바닥에 떨어지지 않는다 ('none' = 모두 보임). 무기·방어구와 장신구(반지·목걸이·허리띠)를 따로 (유저 요청 12-30) */
  lootHide: HideGrade;
  lootHideJewel: HideGrade;
  /** 데리고 다니는 펫과 펫이 줍는 것. [ONLINE] 가진 펫인지는 서버가 확정 */
  pet: PetId | 'none';
  /** 무기·방어구 / 장신구 따로 */
  petPick: PetPick;
  petPickJewel: PetPick;
  /** 자동 물약: 체력·마나가 일정 비율 아래로 떨어지면 알아서 마신다 (기준은 data/potions.ts) */
  autoPotion: boolean;
  /** 화면 속도 (유저: 폰 발열 — 고르게): 0 = 최대 (화면 주사율 그대로), 60, 30 */
  fpsCap: 0 | 60 | 30;
  /** 설정 판: 2 = 화면 속도 기본값이 최대 → 60 (유저: 발열), 3 = fps 표시 기본값 꺼짐 */
  v?: number;
}

const KEY = 'darkreinforce_settings';

const DEFAULTS: GameSettings = { sfx: 1, music: 0.8, vibration: true, shake: true, quality: 'high', showFps: false, lootHide: 'none', lootHideJewel: 'none', pet: 'crow', petPick: 'rare', petPickJewel: 'rare', autoPotion: true, fpsCap: 60, v: 3 };

function load(): GameSettings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const old = JSON.parse(raw) as Partial<GameSettings> & { saver?: boolean };
      // 예전 '배터리 절약' 켜짐 → 30
      if (old.fpsCap === undefined && old.saver) old.fpsCap = 30;
      delete old.saver;
      if ((old.v ?? 1) < 2 && !old.fpsCap) old.fpsCap = 60;
      if ((old.v ?? 1) < 3) old.showFps = false;
      old.v = 3;
      // 하나로 묶여 있던 때: 레어까지 숨겼어도 장신구는 노말만 (유저: 장신구는 레어도 계속 주워야 함)
      if (old.lootHide && !old.lootHideJewel) old.lootHideJewel = old.lootHide === 'none' ? 'none' : 'normal';
      if (old.petPick && !old.petPickJewel) old.petPickJewel = old.petPick; // 하나이던 때 고른 대로
      return { ...DEFAULTS, ...old };
    }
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
