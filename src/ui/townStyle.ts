// 마을 창 스타일 (유저 2026-12-24: 회색 돌판 창이 보기 안 좋음 → 뒤로 어두워진 마을이 보이고, 얇은 금줄 두른 검은 판).
// menuStyle.ts 뒤에 붙어서 마을 창(#townpanel)만 덮어쓴다. 가방·능력치·스킬 창은 그대로.

const ART = import.meta.env.BASE_URL + 'art/';
const V = '?v=' + __ASSET_V__;

export const TOWN_CSS = `
#townpanel { background: radial-gradient(ellipse 75% 95% at 50% 42%, rgba(6,4,3,0.8), rgba(3,2,2,0.95)); }
#townpanel.fresh > * { animation: tpin 0.16s ease-out; }
@keyframes tpin { from { opacity: 0; } to { opacity: 1; } }

/* 위 줄: 상인 얼굴·이름 | 골드 | 닫기 */
#townpanel .top { border: 0; border-image: none; background: none; padding: 0 2px; margin: 0; height: 46px; gap: 10px; position: relative; z-index: 2; }
#townpanel .top .title { font-size: 20px; color: #e8c888; text-shadow: 0 1px 4px #000; }
#townpanel .face { width: 56px; height: 56px; flex: none; margin: 0 0 -14px 2px; border-radius: 50%; overflow: hidden; border: 2px solid #b98a4e; background: radial-gradient(circle at 50% 30%, #4a3524, #0c0806); box-shadow: 0 3px 12px #000; }
#townpanel .face img { display: block; width: 226%; margin: -5% 0 0 -62%; filter: brightness(1.9) contrast(1.05); }
#townpanel .top .gold { font-size: 16px; gap: 5px; color: #f0c565; }
#townpanel .top .gold img { width: 24px; height: 24px; margin-left: 9px; }
#townpanel button.round { width: 38px; height: 38px; min-height: 0; flex: none; margin: 0; padding: 0; border: 1px solid #6b533a; border-image: none; border-radius: 50%; background: rgba(12,9,8,0.8); color: #cdb48a; font-size: 16px; line-height: 1; }
#townpanel .top .close { margin-left: 8px; }

/* 판 */
#townpanel .shop { max-width: 1040px; margin: 0 auto; }
#townpanel .shop > .col, #townpanel .wplist, #townpanel .phero > .col {
  position: relative; border: 1px solid #4d3a28; border-image: none; padding: 12px 12px 8px;
  background: linear-gradient(180deg, rgba(14,10,8,0.95), rgba(10,7,6,0.91)); box-shadow: 0 8px 30px #000, inset 0 1px 0 #8f6a3e;
}
#townpanel .tt, #townpanel .result, #townpanel .bulk, #townpanel .cmp > div, #townpanel .cmp2 > div {
  border: 1px solid #3a2c20; border-image: none; background: rgba(20,14,11,0.9);
}
#townpanel .cmp2 > div { padding: 0; border: 0; background: none; min-width: 0; }
#townpanel .h { font-size: 15px; }
#townpanel .invgrid, #townpanel .eqrow { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 5px; clear: both; }
#townpanel .eqrow { margin-bottom: 8px; padding-right: 4px; }
#townpanel .invgrid .cell, #townpanel .eqrow .cell, #townpanel .stashgrid .cell { width: 100%; height: auto; aspect-ratio: 1; }
#townpanel .stashgrid { grid-template-columns: repeat(6, minmax(0, 1fr)); }
#townpanel .goods { padding: 7px 0; }

/* 이동 지점: 한 장 = 한 줄 */
#townpanel .wplist { max-width: 900px; padding: 6px 12px; }
#townpanel .wpact { flex: 1 1 0; min-height: 50px; max-height: 72px; display: grid; grid-template-columns: minmax(104px, 1.05fr) 1.3fr 1fr 1fr 1.1fr; gap: 8px; align-items: center; border-bottom: 1px solid rgba(70,53,38,0.5); }
#townpanel .wpact:last-child { border-bottom: 0; }
#townpanel .wpact .a { color: #cdb48a; font-size: 16px; line-height: 1.2; white-space: nowrap; }
#townpanel .wpact .a small { display: block; font-size: 12px; color: #8d7a5c; }
#townpanel .wpact.cur .a { color: #ffe0a0; }
#townpanel .wpact .a small b, #townpanel .wpnote b { color: #9fc26a; }
#townpanel .wpnote { flex: none; padding: 8px 2px 2px; font-size: 13px; color: #a8957a; text-align: center; }
#townpanel .wpact .wp { display: flex; align-items: center; gap: 9px; height: 42px; min-height: 0; margin: 0; padding: 0 10px; border: 1px solid #a87c44; border-image: none; border-radius: 3px; background: linear-gradient(180deg, #57402a, #33241a); color: #fff0d4; font-size: 17px; text-align: left; white-space: nowrap; line-height: 1.15; }
#townpanel .wpact .wp span { overflow: hidden; text-overflow: ellipsis; }
#townpanel .wpact .wp small { display: block; font-size: 12px; color: #ffc860; }
#townpanel .wpact .wp i { flex: none; width: 9px; height: 9px; transform: rotate(45deg); background: #58a8ff; border: 1px solid #cfe6ff; box-shadow: 0 0 9px #3a90ff; }
#townpanel .wpact .wp.town i { background: #ffb450; border-color: #ffe8c0; box-shadow: 0 0 9px #ff9020; }
#townpanel .wpact .wp.boss i { background: #ff4830; border-color: #ffc8b0; box-shadow: 0 0 9px #ff3010; }
#townpanel .wpact .wp:active { background: linear-gradient(180deg, #7a2c18, #40160c); }
#townpanel .wpact .wp.here { opacity: 1; filter: none; border: 2px solid #ffd060; color: #ffe8b8; background: rgba(120,80,30,0.28); }
#townpanel .wpact .wp.no { opacity: 1; filter: none; border: 1px dashed #4a3c2e; background: none; color: #8d7f6a; font-size: 14px; }
#townpanel .wpact .wp.no i { background: none; border-color: #4a4036; box-shadow: none; }

/* 균열 순위 */
#townpanel .wplist.rank { max-width: 720px; }
#townpanel .rankrow { gap: 14px; min-height: 46px; padding: 3px 10px; border-bottom: 1px solid rgba(70,53,38,0.5); flex: none; }
#townpanel .rankrow.me { background: linear-gradient(90deg, rgba(216,168,80,0.22), rgba(216,168,80,0)); }
#townpanel .rankrow .no { flex: none; width: 30px; height: 30px; box-sizing: border-box; border: 1px solid var(--m); border-radius: 50%; display: grid; place-items: center; color: #b8a88c; font-size: 15px; }
#townpanel .rankrow.top3 .no { color: #17100a; border: 0; background: radial-gradient(circle at 38% 30%, #fff, var(--m) 55%); box-shadow: 0 0 10px color-mix(in srgb, var(--m) 45%, transparent); }
#townpanel .rankrow .nm { font-size: 17px; color: #eadbbd; line-height: 1.2; }
#townpanel .rankrow.top3 .nm { color: var(--m); }
#townpanel .rankrow .nm small { display: block; font-size: 12px; color: #8d7a5c; }
#townpanel .rankrow .wpn { display: flex; align-items: center; gap: 4px; width: 78px; color: #d9b768; font-size: 14px; }
#townpanel .rankrow .wpn img { width: 36px; height: 36px; object-fit: contain; }
#townpanel .rankrow .tm { font-size: 19px; color: #ffe8b8; min-width: 56px; text-align: right; }

/* 진열대 */
#townpanel .col.stall { display: flex; flex-direction: column; overflow: hidden; padding-top: 16px; }
#townpanel .shelf { flex: 1; min-height: 0; overflow-y: auto; display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 6px 8px; align-content: start; padding: 3px; }
#townpanel .best { flex: none; display: grid; grid-template-columns: 2fr repeat(3, minmax(0, 1fr)); gap: 0 8px; align-items: center; padding: 3px 3px 8px; margin-bottom: 7px; border-bottom: 1px solid #4d3a28; }
#townpanel .best .cap { font-size: 13px; line-height: 1.35; color: #9d8a6c; }
#townpanel .best .cap b { display: block; margin-bottom: 3px; font-size: 16px; font-weight: normal; color: #e09a48; }
#townpanel .best .hold { position: absolute; left: 3px; top: 3px; padding: 1px 5px; font-style: normal; font-size: 12px; color: #1a0f06; background: #e0a850; border-radius: 3px; pointer-events: none; }
#townpanel .ware.sold { color: #6d5e4a; }
#townpanel .ware { position: relative; text-align: center; font-size: 13px; line-height: 1.3; color: #d9b768; }
#townpanel .ware .cell { width: 100%; height: auto; aspect-ratio: 1; }
#townpanel .ware .cell.sel { outline: 2px solid #ffe0a0; outline-offset: 0; }
#townpanel .ware.poor { color: #c0604c; }
#townpanel .buybar { flex: none; min-height: 54px; display: flex; align-items: center; gap: 10px; margin-top: 6px; padding-top: 6px; border-top: 1px solid #4d3a28; }
#townpanel .buybar > div { flex: 1; min-width: 0; line-height: 1.3; }
#townpanel .buybar .nm { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
#townpanel .buybar .csum { margin: 0; gap: 0 10px; font-size: 13px; max-height: 2.7em; overflow: hidden; }
#townpanel .buybar button { flex: none; margin: 0; white-space: nowrap; }

/* 물건 설명: 고른 물건 맞은편 판을 덮는다 */
#townpanel .col.detail { display: flex; flex-direction: column; overflow: hidden; padding: 8px 8px 6px; }
#townpanel .detail .scr { flex: 1; min-height: 0; overflow-y: auto; font-size: 13.5px; }
#townpanel .detail .csum { font-size: 14px; margin: 0 2px 6px; gap: 2px 12px; }
#townpanel .detail .cmp2 { gap: 6px; }
#townpanel .detail .tt { margin: 0; padding: 7px 8px; }
#townpanel .detail .big { font-size: 15px; }
#townpanel .detail .cmp2 .tt-head { gap: 6px; }
#townpanel .detail .cmp2 .tt-iconwrap { width: 40px; height: 40px; }
#townpanel .detail .cmp2 .tt-name { font-size: 14.5px; line-height: 1.25; }
#townpanel .detail .cmp2 .tt-sub { font-size: 11.5px; line-height: 1.3; }
#townpanel .detail details { margin: 6px 2px; }
#townpanel .detail .acts { flex: none; display: flex; justify-content: flex-end; padding-top: 5px; border-top: 1px solid #3a2c20; }
#townpanel .detail .acts button { margin: 0 0 0 4px; }

/* 선택창 (디아블로처럼 상인 옆에) */
#townpanel.k-talk { padding: 0; background: none; }
#townpanel .talkbg { position: absolute; inset: 0; }
#townpanel .plate { position: absolute; width: 246px; max-height: calc(100% - 12px); overflow-y: auto; background: linear-gradient(180deg, rgba(14,10,8,0.58), rgba(9,6,5,0.5)); border: 1px solid rgba(185,138,78,0.75); box-shadow: 0 6px 22px rgba(0,0,0,0.55); padding: 10px 0 6px; text-shadow: 0 1px 3px #000; }
#townpanel .plate.wide { width: 330px; }
#townpanel .plate .who { padding: 0 16px; font-size: 19px; color: #e8c888; letter-spacing: 1px; }
#townpanel .plate .line { padding: 2px 16px 9px; font-size: 14px; line-height: 1.4; color: #b8a88c; min-height: 1.4em; }
#townpanel .plate button.opt { display: flex; align-items: center; gap: 12px; width: 100%; height: 44px; min-height: 0; margin: 0; padding: 0 16px; border: 0; border-top: 1px solid rgba(70,53,38,0.55); border-image: none; background: none; color: #e9dcc3; font-size: 18px; text-align: left; }
#townpanel .plate button.opt:active { background: linear-gradient(90deg, rgba(130,46,24,0.85), rgba(130,46,24,0)); color: #fff1d8; filter: none; }
#townpanel .plate button.opt.first { background: linear-gradient(90deg, rgba(106,36,20,0.75), rgba(106,36,20,0)); }
#townpanel .plate button.opt.sub { height: 37px; font-size: 16px; color: #a8967a; }
#townpanel .plate .opt img { width: 28px; height: 28px; object-fit: contain; }
#townpanel .plate .opt i { width: 28px; text-align: center; font-style: normal; font-size: 18px; color: #8d7a5c; }
#townpanel .plate .opt i.hot { color: #ffd070; font-size: 22px; font-weight: bold; }
#townpanel .plate .pg { padding: 4px 16px 8px; }
#townpanel .plate .pg .say { font-style: italic; color: #d8c8a8; line-height: 1.45; margin: 2px 0 6px; }

/* 균열 문 (크기는 화면에 맞춤: --u = 높이 390px 화면의 1px, 폭이 모자라면 줄임).
   --m = 양옆에 비워 두는 자리: 폰 앞 카메라에 기록 칸이 잘림 (유저). 폰이 알려 주는 값, 안 알려 주면 길쭉한 화면일수록 넓게 */
#townpanel.k-weekly { background: radial-gradient(ellipse 60% 90% at 50% 46%, rgba(12,8,7,0.8) 0, rgba(5,3,3,0.96) 70%); }
#townpanel.k-rift { background: radial-gradient(ellipse 46% 75% at 50% 46%, rgba(26,8,42,0.72) 0, rgba(10,4,16,0.9) 55%, rgba(4,2,6,0.97) 100%); }
#townpanel .rift { --m: max(env(safe-area-inset-left), env(safe-area-inset-right), (100vw - 177.8vh) / 3); --u: min(0.2564vh, (100vw - 2 * var(--m)) * 0.00123); position: absolute; left: 0; right: 0; top: 50%; height: calc(390 * var(--u)); transform: translateY(-50%); pointer-events: none; word-break: keep-all; }
#townpanel.k-rift .body, #townpanel.k-weekly .body { position: static; }
#townpanel .rift button { pointer-events: auto; }
#townpanel .rift .glow { position: absolute; left: 50%; top: 44%; width: calc(560 * var(--u)); height: calc(420 * var(--u)); transform: translate(-50%, -50%); background: radial-gradient(closest-side, rgba(154,64,255,0.33), rgba(96,32,192,0.13) 55%, transparent); }
#townpanel .rift .gate { position: absolute; left: 50%; top: calc(40 * var(--u)); width: calc(310 * var(--u)); height: calc(298 * var(--u)); transform: translateX(-50%); }
#townpanel .rift .gate .g { position: absolute; inset: 0; width: 100%; height: 100%; }
#townpanel .rift .hole { position: absolute; left: 24.4%; top: 17.3%; width: 51.2%; height: 63.3%; }
#townpanel .rift .hole div { width: 100%; height: 100%; transform: scaleY(1.2); }
#townpanel .rift .hole img { width: 100%; display: block; filter: brightness(1.25) saturate(1.15); animation: tpspin 13s linear infinite; }
#townpanel .rift .hole div { display: flex; align-items: center; }
@keyframes tpspin { to { transform: rotate(-360deg); } }
#townpanel .rift .rule { position: absolute; left: 0; right: 0; top: calc(8 * var(--u)); text-align: center; text-shadow: 0 0 14px #a040ff, 0 1px 3px #000; font-size: max(13px, calc(13.5 * var(--u))); color: #cdbfd8; line-height: 1.35; }
#townpanel .rift .rule b { display: block; font-size: calc(23 * var(--u)); color: #e6c8ff; letter-spacing: 3px; }
#townpanel .rift .floor { position: absolute; left: 50%; top: calc(118 * var(--u)); width: calc(372 * var(--u)); height: calc(124 * var(--u)); transform: translateX(-50%); display: flex; align-items: center; justify-content: space-between; }
#townpanel .rift .floor > div { flex: 1; text-align: center; text-shadow: 0 0 12px #000, 0 0 5px #000, 0 2px 3px #000; line-height: 1.25; }
#townpanel .rift .floor b { display: block; font-size: calc(46 * var(--u)); line-height: 1.1; color: #fff0d8; }
#townpanel .rift .floor span { display: block; color: #ffc4b4; font-weight: bold; font-size: max(13px, calc(15 * var(--u))); letter-spacing: 1px; }
#townpanel .rift .floor small { display: block; color: #ffd98a; font-size: max(13px, calc(14 * var(--u))); }
#townpanel .rift .floor.lord b { color: #ffb0a0; }
#townpanel .rift .floor button { flex: none; margin: 0; padding: 0; width: max(44px, calc(46 * var(--u))); height: max(44px, calc(46 * var(--u))); font-size: calc(17 * var(--u)); border-radius: 50%; }
#townpanel .rift .floor button:disabled { opacity: 0.25; }
#townpanel .rift .side h4.fp { margin-top: calc(22 * var(--u)); }
#townpanel .rift .prizes { display: grid; grid-template-columns: auto auto; justify-content: start; gap: 6px 16px; color: #f2dfb4; }
#townpanel .rift .prizes span { display: flex; align-items: center; gap: 6px; }
#townpanel .rift .prizes img { width: calc(24 * var(--u)); height: calc(24 * var(--u)); object-fit: contain; flex: none; }
#townpanel .rift .keys { position: absolute; left: 50%; top: calc(266 * var(--u)); transform: translateX(-50%); display: flex; align-items: center; gap: calc(9 * var(--u)); }
#townpanel .rift .keys b { font-size: calc(26 * var(--u)); color: #e6d2ff; text-shadow: 0 2px 4px #000; }
#townpanel .rift .keys small { font-size: 0.62em; color: #a893c0; font-weight: normal; }
#townpanel .rift .ks { width: calc(50 * var(--u)); height: calc(50 * var(--u)); border-radius: 50%; background: radial-gradient(circle, #0a0710 55%, #1b1420); border: 2px solid #4d3f33; box-shadow: inset 0 0 10px #000, 0 2px 5px #000; display: grid; place-items: center; }
#townpanel .rift .ks img { width: 76%; height: 76%; filter: grayscale(1) brightness(0.22); opacity: 0.75; }
#townpanel .rift .ks.on { border-color: #b98cff; box-shadow: inset 0 0 12px #7a30d0, 0 0 12px rgba(154,80,255,0.6); }
#townpanel .rift .ks.on img { filter: none; opacity: 1; }
#townpanel .rift .go { position: absolute; left: 50%; bottom: calc(10 * var(--u)); transform: translateX(-50%); margin: 0; white-space: nowrap; min-width: calc(160 * var(--u)); min-height: calc(46 * var(--u)); font-size: max(17px, calc(19 * var(--u))); }
#townpanel .rift .side { position: absolute; top: calc(108 * var(--u)); width: calc(178 * var(--u)); font-size: max(14px, calc(14 * var(--u))); text-shadow: 0 1px 3px #000; line-height: 1.35; }
#townpanel .rift .side.l { right: calc(50% + 210 * var(--u)); }
#townpanel .rift .side.r { left: calc(50% + 210 * var(--u)); }
#townpanel .rift .side h4 { margin: 0 0 8px; font-size: inherit; font-weight: normal; color: #c9a878; letter-spacing: 2px; padding-bottom: 5px; border-bottom: 1px solid rgba(107,79,138,0.45); }
#townpanel .rift .row { display: flex; justify-content: space-between; align-items: baseline; margin: 5px 0; }
#townpanel .rift .row b { color: #f2dfb4; font-size: 1.25em; }
#townpanel.k-rift .top, #townpanel.k-weekly .top { justify-content: flex-end; }
#townpanel .gtabs { margin: 0 auto 0 max(0px, (100vw - 177.8vh) / 3 - 14px); display: flex; gap: 4px; }
#townpanel .gtabs .tab { margin: 0; white-space: nowrap; }
#townpanel .gtabs .hot { margin-left: 5px; font-style: normal; font-weight: bold; color: #ffd070; }

/* 주간 보스 (균열 문 창의 둘째 쪽) */
#townpanel .weekly .glow { background: radial-gradient(closest-side, color-mix(in srgb, var(--g) 42%, transparent), color-mix(in srgb, var(--g) 14%, transparent) 55%, transparent); }
#townpanel .weekly .boss { position: absolute; left: 50%; bottom: calc(64 * var(--u)); height: calc(268 * var(--u)); transform: translateX(-50%); filter: brightness(1.3); }
#townpanel .weekly.pick .boss { filter: grayscale(0.7) brightness(0.6); }
#townpanel .weekly .rule { text-shadow: 0 0 14px var(--g), 0 1px 3px #000; color: #d8cdbd; }
#townpanel .weekly .rule b { color: #ffe6c0; }
#townpanel .weekly .side h4 + div { color: #f0dfc0; margin-bottom: 18px; }
#townpanel .weekly .prize { display: flex; align-items: center; gap: 9px; color: #e2d3b6; margin: 0 !important; }
#townpanel .weekly .prize b { color: #ffe0a0; }
#townpanel .weekly .prize img { width: calc(38 * var(--u)); height: calc(38 * var(--u)); object-fit: contain; flex: none; }
#townpanel .weekly .or { padding: 3px 0 3px calc(47 * var(--u)); color: #8d7a5c; font-size: 0.9em; }
#townpanel .weekly .done .prize, #townpanel .weekly .done .or { opacity: 0.4; }
#townpanel .weekly .got { margin-top: 12px; color: #a8d890; }
#townpanel .weekly .card { position: absolute; top: calc(92 * var(--u)); width: calc(190 * var(--u)); height: calc(196 * var(--u)); margin: 0; padding: 0 8px; display: flex; flex-direction: column; align-items: center; justify-content: center; border: 1px solid #5c4429; border-image: none; border-radius: 4px; background: linear-gradient(180deg, rgba(28,20,15,0.94), rgba(12,8,7,0.94)); color: #e2d3b6; font-size: max(14px, calc(15 * var(--u))); line-height: 1.35; box-shadow: 0 6px 20px #000; }
#townpanel .weekly .card.l { right: calc(50% + 84 * var(--u)); }
#townpanel .weekly .card.r { left: calc(50% + 84 * var(--u)); }
#townpanel .weekly .card img { width: calc(74 * var(--u)); height: calc(74 * var(--u)); object-fit: contain; }
#townpanel .weekly .card b { color: var(--p); font-size: 1.15em; margin-top: 6px; }
#townpanel .weekly .card small { color: #a8967a; margin-top: 6px; font-size: max(12px, calc(12.5 * var(--u))); }
#townpanel .weekly .card.on { border-color: var(--p); box-shadow: 0 0 18px color-mix(in srgb, var(--p) 45%, transparent), inset 0 0 22px color-mix(in srgb, var(--p) 20%, transparent); }
`;

/** 상인 얼굴 (마을에 서 있는 그림의 머리 부분) */
export const npcFaceUrl = (act: number, kind: string): string => `${ART}npcs/npc_${act}_${kind}.png${V}`;
export const riftArtUrl = (name: 'rift_gate' | 'rift_swirl'): string => `${ART}town/${name}.png${V}`;
export const bossCardUrl = (id: string): string => `${ART}bosses/card_${id}.webp${V}`;
export const uiArtUrl = (name: string): string => `${ART}ui/${name}.png${V}`;
