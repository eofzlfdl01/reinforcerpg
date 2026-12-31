import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { createCharacter } from '../src/core/character';
import { generateItem, makeBaseItem } from '../src/core/items';
import { SeededRng } from '../src/core/rng';
import { packGear, podiumLine, rankEntry, rankName, rankScore, readGear, readRow, usedTest, type RankEntry } from '../src/core/rank';
import { riftWeek } from '../src/core/riftWeek';
import { createEmptySave, normalizeSave, type SaveData } from '../src/core/save';
import { isWalkable } from '../src/core/collision';
import { generateTownMap } from '../src/core/mapgen';
import { AREAS, PODIUM, type TownAreaData } from '../src/data/areas';
import { townArtOf, townBlocks } from '../src/core/town';
import { TOWN_ART } from '../src/data/townArt';
import { EQUIP_SLOT_KEYS, ITEM_BASES } from '../src/data/items';
import { CLASSES } from '../src/data/classes';
import { PROGRESSION } from '../src/data/player';
import { PODIUM_LINES, RANK } from '../src/data/rank';
import { RankBoard } from '../src/save/rank';
import { RankDenied, type RankApi, type RawRow } from '../src/save/rankApi';

const NOW = Date.UTC(2026, 11, 23, 9);
const WEEK = riftWeek(NOW);
function saveWith(...secs: (number | null)[]): SaveData {
  const s = createEmptySave();
  secs.forEach((sec, i) => {
    const c = createCharacter(`용사${i}`, `c${i}`, 'mage');
    c.level = 40;
    if (sec !== null) c.riftRecords = { week: { hard: { sec, bosses: [], week: WEEK, lv: 38, gear: 'weapon=staff3+7' } } };
    s.characters[i] = c;
  });
  return s;
}

describe('순위에 올릴 기록', () => {
  it('캐릭터 중 가장 깊이, 같은 층이면 가장 빨리 깬 이번 주 어려움 기록', () => {
    expect(rankEntry(saveWith(500, 300, null), WEEK)).toMatchObject({ name: '용사1', floor: 1, sec: 300, lv: 38, cls: 'mage' });
    const deep = saveWith(500, 300, 900);
    deep.characters[2]!.riftRecords!.week!.hard!.floor = 4;
    expect(rankEntry(deep, WEEK)).toMatchObject({ name: '용사2', floor: 4, sec: 900 });
    // 아무리 빨라도 한 층 깊은 쪽이 위
    expect(rankScore({ floor: 5, sec: RANK.maxSec })).toBeGreaterThan(rankScore({ floor: 4, sec: RANK.minSec }));
    expect(rankEntry(saveWith(500), WEEK + 1)).toBeNull();
    expect(rankEntry(saveWith(null), WEEK)).toBeNull();
  });
  it('고친 저장·테스트 도구·말이 안 되는 시간·낮은 레벨은 안 올림', () => {
    expect(rankEntry({ ...saveWith(300), edited: true }, WEEK)).toBeNull();
    const t = saveWith(300);
    t.characters[0]!.riftRecords!.week!.hard!.test = true;
    expect(rankEntry(t, WEEK)).toBeNull();
    expect(rankEntry(saveWith(RANK.minSec - 1), WEEK)).toBeNull();
    const low = saveWith(300);
    low.characters[0]!.riftRecords!.week!.hard!.lv = 10;
    expect(rankEntry(low, WEEK)).toBeNull();
  });
  it('이미 올린 것보다 나을 때만', () => {
    const s = saveWith(300);
    s.rankSent = { week: WEEK, score: rankScore({ floor: 1, sec: 300 }) };
    expect(rankEntry(s, WEEK)).toBeNull();
    s.rankSent = { week: WEEK, score: rankScore({ floor: 1, sec: 301 }) };
    expect(rankEntry(s, WEEK)).not.toBeNull();
    s.rankSent = { week: WEEK - 1, score: rankScore({ floor: 3, sec: 200 }) };
    expect(rankEntry(s, WEEK)).not.toBeNull();
  });
  it('테스트로 받은 장비를 끼면 표시, 저장했다 불러와도 남음', () => {
    const c = createCharacter('a', 'a', 'mage');
    expect(usedTest(c)).toBe(false);
    c.equipment.helm = { ...generateItem(5, 'rare', new SeededRng(1), 'helm'), test: true };
    expect(usedTest(c)).toBe(true);
    const s = createEmptySave();
    s.characters[0] = c;
    s.rankSent = { week: 3, score: 9800 };
    const back = normalizeSave(JSON.parse(JSON.stringify(s)));
    expect(usedTest(back.characters[0]!)).toBe(true);
    expect(back.rankSent).toEqual({ week: 3, score: 9800 });
    // 층이 생기기 전에 올린 표시는 버려서 다시 올림
    expect(normalizeSave(JSON.parse(JSON.stringify({ ...s, rankSent: { week: 3, sec: 200 } }))).rankSent).toBeUndefined();
  });
});

describe('받은 기록 다듬기', () => {
  it('장비 글자: 우리 게임 아이템만, 제자리만', () => {
    const c = createCharacter('a', 'a', 'berserker');
    c.equipment.armor = makeBaseItem('armor1', new SeededRng(1));
    c.equipment.weapon!.enhance = 9;
    const g = readGear(packGear(c.equipment));
    expect(g).toMatchObject({ weapon: { baseId: c.equipment.weapon!.baseId, enhance: 9 }, armor: { baseId: 'armor1' } });
    expect(readGear('weapon=armor1+3,helm=<img>+1,armor=nope+2,weapon=x+999,toString=armor1+1,ring=ring1+0')).toEqual({});
    expect(readGear('armor=armor1+99u77').armor).toMatchObject({ enhance: 10, grade: 'unique' });
  });
  it('장비 글자: 등급·유니크 이름·세트까지 그대로, 다 껴도 서버가 받는 길이', () => {
    const rng = new SeededRng(5);
    for (const grade of ['rare', 'unique', 'set'] as const) {
      const c = createCharacter('a', 'a', 'paladin');
      for (const k of EQUIP_SLOT_KEYS) {
        const slot = k.startsWith('ring') ? 'ring' : k;
        c.equipment[k] = { ...generateItem(50, grade, rng, slot as 'ring'), enhance: 10 };
      }
      const text = packGear(c.equipment);
      expect(text.length).toBeLessThanOrEqual(RANK.gearMax);
      const g = readGear(text);
      for (const k of EQUIP_SLOT_KEYS) {
        const it = c.equipment[k]!;
        expect(g[k], k).toMatchObject({ baseId: it.baseId, enhance: 10, grade: it.grade });
        if (it.grade === 'unique' || it.grade === 'set') expect(g[k]!.name).toBe(it.name);
      }
    }
    const longest = EQUIP_SLOT_KEYS.map((k) => `${k}=${ITEM_BASES.filter((b) => b.slot === (k.startsWith('ring') ? 'ring' : k)).sort((a, b) => b.id.length - a.id.length)[0].id}+10u3`).join(',');
    expect(longest.length).toBeLessThanOrEqual(RANK.gearMax);
  });
  it('단상에서 하는 말', () => {
    const row = readRow('u', { name: 'a', cls: 'mage', lv: 40, floor: 8, sec: 245.6, gear: '' })!;
    expect(podiumLine(row, 0, { me: false, last: false }, 0)).toBe('8층, 4분 5초. 따라올 수 있겠나?');
    expect(podiumLine(row, 0, { me: true, last: false }, 0.9)).toBe(PODIUM_LINES.me[0]);
    for (const c of Object.keys(CLASSES)) for (let p = 0; p < 3; p++) for (const last of [true, false]) for (const x of [0, 0.5, 0.999]) expect(podiumLine({ ...row, cls: c as 'mage' }, p, { me: false, last }, x)).not.toMatch(/undefined|\{/);
  });
  it('이름: 나쁜 말·이상한 글자', () => {
    expect(rankName('철수')).toBe('철수');
    expect(rankName('시1발')).toBe('이름 모를 용사');
    expect(rankName('F.u-C k')).toBe('이름 모를 용사');
    expect(rankName('<b>용</b>')).toBe('b용b');
    expect(rankName('   ')).toBe('이름 모를 용사');
    expect(rankName('가'.repeat(40)).length).toBe(RANK.nameMax);
  });
  it('이상한 줄은 버림', () => {
    expect(readRow('u', { name: 'a', cls: 'mage', lv: 40, floor: 2, sec: 300, gear: '' })).toMatchObject({ floor: 2, sec: 300 });
    for (const floor of [undefined, 0, 'x', RANK.maxFloor + 1]) expect(readRow('u', { name: 'a', cls: 'mage', lv: 40, floor, sec: 300 })).toBeNull();
    expect(readRow('u', { name: 'a', cls: 'toString', lv: 40, floor: 1, sec: 300 })).toBeNull();
    expect(readRow('u', { name: 'a', cls: 'mage', lv: 40, floor: 1, sec: 5 })).toBeNull();
    expect(readRow('u', { name: 3, cls: 'mage', lv: 40, floor: 1, sec: 300 })).toBeNull();
  });
});

/** 가짜 서버: 진짜 규칙처럼 더 낮은 기록은 막음 */
class Fake implements RankApi {
  data = new Map<string, RankEntry>();
  reads = 0;
  writes = 0;
  down = false;
  async top(week: number, n: number): Promise<RawRow[]> {
    if (this.down) throw new Error('끊김');
    this.reads++;
    return [...this.data].flatMap(([k, e]) => (k.startsWith(`${week}/`) ? [{ uid: k.split('/')[1], ...e }] : [])).sort((a, b) => rankScore(b) - rankScore(a)).slice(0, n);
  }
  async mine(week: number, uid: string): Promise<number | null> {
    const e = this.data.get(`${week}/${uid}`);
    return e ? rankScore(e) : null;
  }
  async submit(week: number, uid: string, e: RankEntry): Promise<void> {
    if (this.down) throw new Error('끊김');
    this.writes++;
    const old = this.data.get(`${week}/${uid}`);
    if (old && rankScore(old) >= rankScore(e)) throw new RankDenied('막힘');
    this.data.set(`${week}/${uid}`, e);
  }
}
function setup(save: SaveData, uid: string | null = 'me') {
  const api = new Fake();
  const store = new Map<string, string>();
  const clock = { t: NOW };
  const board = new RankBoard(api, { save: () => save, persist: () => {}, who: async () => (uid ? { uid, token: 't' } : null) }, { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => void store.set(k, v) }, () => clock.t);
  return { api, board, clock };
}
const other = (sec: number, floor = 1): RankEntry => ({ name: '남', cls: 'archer', lv: 45, floor, sec, gear: '' });

describe('올리고 받기', () => {
  it('올리면 몇 등인지, 다시 안 올림, 더 빨라지면 다시', async () => {
    const s = saveWith(300);
    const { api, board } = setup(s);
    api.data.set(`${WEEK}/x`, other(200));
    expect(await board.submit()).toBe(2);
    expect(await board.submit()).toBeNull();
    expect(api.writes).toBe(1);
    s.characters[0]!.riftRecords!.week!.hard!.sec = 150;
    expect(await board.submit()).toBe(1);
    // 남이 한 층 더 깊이 가면 느려도 위
    api.data.set(`${WEEK}/y`, other(1500, 2));
    s.characters[0]!.riftRecords!.week!.hard!.sec = 140;
    expect(await board.submit()).toBe(2);
  });
  it('게스트는 서버를 안 씀', async () => {
    const { api, board } = setup(saveWith(300), null);
    expect(await board.submit()).toBeNull();
    await expect(board.statues()).rejects.toThrow();
    expect(api.reads + api.writes).toBe(0);
  });
  it('인터넷이 없으면 다음에 다시', async () => {
    const { api, board } = setup(saveWith(300));
    api.down = true;
    expect(await board.submit()).toBeNull();
    api.down = false;
    expect(await board.submit()).toBe(1);
  });
  it('다른 기기에서 더 빠른 기록을 올렸으면 그만, 막힌 사람은 3번까지만', async () => {
    const s = saveWith(300);
    const a = setup(s);
    a.api.data.set(`${WEEK}/me`, other(250));
    expect(await a.board.submit()).toBeNull();
    expect(s.rankSent).toEqual({ week: WEEK, score: rankScore({ floor: 1, sec: 250 }) });
    const b = setup(saveWith(300));
    b.api.submit = async () => {
      b.api.writes++;
      throw new RankDenied('막힘');
    };
    for (let i = 0; i < 6; i++) await b.board.submit();
    expect(b.api.writes).toBe(3);
  });
  it('단상: 이번 주가 비면 지난주, 받은 건 잠시 다시 씀', async () => {
    const { api, board, clock } = setup(createEmptySave());
    api.data.set(`${WEEK - 1}/x`, other(200));
    expect(await board.statues()).toMatchObject({ last: true, rows: [{ uid: 'x' }] });
    await board.statues();
    expect(api.reads).toBe(2);
    api.data.set(`${WEEK}/y`, other(400));
    clock.t += RANK.statueCache * 1000 + 1;
    expect(await board.statues()).toMatchObject({ last: false, rows: [{ uid: 'y' }] });
    expect(api.reads).toBe(3);
  });
});

describe('서버 규칙과 숫자가 같은지', () => {
  const rules = readFileSync('firestore.rules', 'utf8');
  it('시간·레벨·이름·직업', () => {
    expect(rules).toContain(`d.sec >= ${RANK.minSec} && d.sec <= ${RANK.maxSec}`);
    expect(rules).toContain(`d.floor >= 1 && d.floor <= ${RANK.maxFloor}`);
    expect(rules).toContain(`d.score > d.floor * ${RANK.floorScore} - d.sec`);
    expect(RANK.floorScore).toBeGreaterThan(RANK.maxSec);
    expect(rules).toContain(`d.lv >= ${RANK.minLevel} && d.lv <= ${RANK.maxLevel}`);
    expect(RANK.maxLevel).toBe(PROGRESSION.maxLevel);
    expect(rules).toContain(`d.name.size() <= ${RANK.nameMax}`);
    expect(rules).toContain(`d.gear.size() <= ${RANK.gearMax}`);
    expect(rules).toContain(`request.query.limit <= ${RANK.top}`);
    expect(Number(/d\.v >= (\d+)/.exec(rules)![1])).toBeLessThanOrEqual(RANK.version);
    for (const c of Object.keys(CLASSES)) expect(rules).toContain(`'${c}'`);
  });
  it('몇째 주인지', () => {
    const m = /toMillis\(\) - (\d+)\) \/ (\d+)/.exec(rules)!;
    const monday = Date.UTC(2026, 11, 20, 15); // 한국 12월 21일 월요일 0시
    for (const t of [monday - 1, monday, monday + 1, NOW, NOW + 3e9, NOW + 9e10]) expect(Math.floor((t - Number(m[1])) / Number(m[2]))).toBe(riftWeek(t));
    expect(riftWeek(monday)).toBe(riftWeek(monday - 1) + 1);
  });
});

describe('명예의 단상과 마을 물건', () => {
  it('쓰는 그림이 모두 있음', () => {
    for (const a of Object.values(AREAS)) {
      if (a.kind !== 'town') continue;
      for (const k of townArtOf(a)) {
        expect(TOWN_ART[k], k).toBeTruthy();
        expect(existsSync(`public/art/town/${k}.png`), k).toBe(true);
      }
    }
  });
  it('마을마다 단상 앞에 설 수 있고, 시작한 곳에서 모든 시설로 걸어갈 수 있음', () => {
    for (let a = 1; a <= 5; a++) {
      const t = AREAS[`act${a}Town`] as TownAreaData;
      const map = generateTownMap(t.width, t.height, t.spawn, townBlocks(t), t.decos, new SeededRng(a * 101), t);
      const o = map.landmarks.origin;
      const seen = new Set<string>();
      const q = [[Math.floor(map.playerStart.x), Math.floor(map.playerStart.y)]];
      while (q.length) {
        const [x, y] = q.pop()!;
        if (seen.has(`${x},${y}`) || !isWalkable(map, x + 0.5, y + 0.5)) continue;
        seen.add(`${x},${y}`);
        q.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
      }
      for (const n of [...t.npcs, ...PODIUM]) {
        // 서서 쓸 수 있는 거리 (TOWN.useRange 1.8)
        const near = [...seen].some((k) => {
          const [x, y] = k.split(',').map(Number);
          return Math.hypot(x + 0.5 - o.x - n.x, y + 0.5 - o.y - n.y) <= 1.6;
        });
        expect(near, `${a}장 ${JSON.stringify(n)}`).toBe(true);
      }
    }
  });
});
