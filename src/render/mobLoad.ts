// 움직이는 몹 그림 불러오기: 이 사냥터에 나오는 몹만 (폰 메모리). 필요 없어진 것은 지운다.

import type Phaser from 'phaser';
import type { FieldAreaData } from '../data/areas';
import { MINIONS } from '../data/minions';
import { MOB_SHEETS, mobSheetKey } from '../data/mobArt';
import { BOSS_PATTERNS, MONSTERS, type MonsterId } from '../data/monsters';

/** 나올 수 있는 몹 → 그림 이름 (불러내는 졸개까지) */
export function mobTexturesOf(ids: MonsterId[]): string[] {
  const seen = new Set<MonsterId>();
  const add = (id: MonsterId | undefined): void => {
    if (!id || seen.has(id) || !MONSTERS[id]) return;
    seen.add(id);
    add(MONSTERS[id].summon?.id as MonsterId | undefined);
  };
  ids.forEach(add);
  return [...new Set([...seen].map((id) => MONSTERS[id].texture))].filter((t) => MOB_SHEETS[t]);
}

/** 이 사냥터에 나올 수 있는 몹: 무리 + 무리에 섞이는 몹(균열) + 준보스·보스가 데려오는 졸개(호위·소환·알) + 도둑(균열에는 없음) */
export function fieldMobs(spawn: FieldAreaData['spawn'], bosses: MonsterId[], thief = true): MonsterId[] {
  const M = BOSS_PATTERNS.summon.minions as Partial<Record<string, MonsterId>>;
  return [...Object.keys(spawn.packWeights), ...Object.keys(spawn.escort?.weights ?? {}), ...(thief ? ['imp'] : []), ...bosses.flatMap((b) => [M[b], M[`${b}_egg`], M[`${b}_egg`] && 'egg']).filter((x): x is MonsterId => !!x)];
}

/** allies = 강령술사: 소환수 그림도 (다른 직업이면 지운다) */
export function queueMobSheets(scene: Phaser.Scene, ids: MonsterId[], allies = false): void {
  const minions = Object.values(MINIONS).map((d) => d.art);
  const want = new Set([...mobTexturesOf(ids), ...(allies ? minions : [])]);
  for (const t of [...Object.keys(MOB_SHEETS), ...minions]) if (!want.has(t) && scene.textures.exists(mobSheetKey(t))) scene.textures.remove(mobSheetKey(t));
  const base = import.meta.env.BASE_URL + 'art/mobs/';
  for (const t of want) {
    const k = mobSheetKey(t);
    if (!scene.textures.exists(k)) scene.load.atlas(k, `${base}${k}.webp?v=${__ASSET_V__}`, `${base}${k}.json?v=${__ASSET_V__}`);
  }
}
