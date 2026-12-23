// 사람꼴 보스 그림 묶음 불러오기: 이번에 싸울 보스 것만 (폰 메모리). 필요 없어진 것은 지운다.

import type Phaser from 'phaser';
import { BOSS_SHEETS, bossSheetKey } from '../data/bossArt';

export function queueBossSheets(scene: Phaser.Scene, ids: string[]): void {
  const want = new Set(ids.filter((id) => BOSS_SHEETS[id]));
  for (const id of Object.keys(BOSS_SHEETS)) if (!want.has(id) && scene.textures.exists(bossSheetKey(id))) scene.textures.remove(bossSheetKey(id));
  const base = import.meta.env.BASE_URL + 'art/bosses/';
  // 쪽 그림 이름에는 이미 내용 도장(?v=)이 붙어 있음 (boss_sheet.py)
  for (const id of want) if (!scene.textures.exists(bossSheetKey(id))) scene.load.multiatlas(bossSheetKey(id), `${base}boss_${id}.json?v=${__ASSET_V__}`, base);
}
