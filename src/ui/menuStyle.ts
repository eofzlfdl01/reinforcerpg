// 메뉴·상점·타이틀 화면 스타일
// 다크 판타지 톤은 유지하되, 오래 봐도 눈이 덜 피곤하게: 글씨 크게, 대비 높게, 테두리·장식 줄이고, 여백 넉넉히.

import { HERO_BREATH } from '../data/art';
import { ARMOR_SHINE } from '../data/enhance';
import { heroBreath } from '../render/heroBreath';

/** 가방·캐릭터 만들기 사람 그림의 숨쉬기 (필드·선택창과 같은 움직임, 두 번 쉬면 한 바퀴) */
const BREATH_FRAMES = [...Array(17).keys()]
  .map((i) => {
    const b = heroBreath((i / 16) * HERO_BREATH.sec * 2);
    return `${(i / 16) * 100}% { transform: scaleY(${b.sy.toFixed(5)}) rotate(${b.rot.toFixed(5)}rad); }`;
  })
  .join(' ');

/** UI 그림 폴더 (public/art/ui) */
const UI = import.meta.env.BASE_URL + 'art/ui/';
/** 그림 버전 (새로 올린 그림이 폰 캐시에 막히지 않게) */
const V = '?v=' + __ASSET_V__;
/** 창 바탕: 거친 검은 돌 (이어 붙여도 이음새 없는 잡음 무늬) */
const STONE = `url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.75' numOctaves='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.11  0 0 0 0 0.1  0 0 0 0 0.09  0 0 0 0.6 0'/></filter><rect width='100%25' height='100%25' filter='url(%23n)'/></svg>"), linear-gradient(#151413, #0d0c0b)`;

export const MENU_CSS = `
.overlay {
  position: fixed; inset: 0; z-index: 5;
  display: flex; flex-direction: column;
  background: #0b0908;
  color: #ece2cf; font-family: serif; font-size: 15px; line-height: 1.45;
  padding: max(6px, env(safe-area-inset-top)) max(14px, env(safe-area-inset-right)) max(6px, env(safe-area-inset-bottom)) max(14px, env(safe-area-inset-left));
  box-sizing: border-box; touch-action: manipulation; user-select: none; -webkit-user-select: none;
  --cell: min(78px, 16.5vh);
  /* 스킬 창 아이콘 (유저: 더 크게 — 트리는 위아래로 스크롤되니 화면 높이에 덜 묶이게) */
  --node: min(80px, 17vh);
  --rowh: calc(var(--node) + min(22px, 4.5vh));
  --panel: #15110f;
  --line: #3a2c22;
  --gold: #e3bd78;
  --dim: #ab9b80;
}
.overlay * { box-sizing: border-box; }
.overlay button {
  font-family: serif; font-size: 15px; color: #f2e6cf;
  background: #241a14; border: 1px solid #5a4430; border-radius: 6px;
  padding: 8px 14px; margin: 3px; cursor: pointer; min-height: 38px;
}
.overlay button:active { background: #3a2a1c; }
.overlay button:disabled { color: #7a6c5a; border-color: #2e241c; background: #15110f; }
.overlay button.main { background: #4a2a16; border-color: #c89a5a; color: #fff0d0; }
.overlay button.big { font-size: 17px; padding: 10px 26px; }
.overlay .top { display: flex; align-items: center; gap: 4px; padding: 2px 0 6px; border-bottom: 1px solid var(--line); flex: none; }
.overlay .title { font-size: 18px; color: var(--gold); letter-spacing: 1px; }
.overlay .tab { font-size: 16px; padding: 6px 16px; position: relative; background: transparent; border-color: transparent; color: #c8b89c; }
.overlay .tab.on { color: #fff0d0; border-color: #c89a5a; background: #2a1c12; }
.overlay .dot { position: absolute; top: 4px; right: 4px; width: 8px; height: 8px; border-radius: 50%; background: #e03030; }
.overlay .gold { margin-left: auto; color: var(--gold); display: flex; align-items: center; gap: 4px; font-size: 15px; }
.overlay .gold img, .overlay img.inl { width: 24px; height: 24px; vertical-align: middle; object-fit: contain; }
.overlay .close { margin-left: 10px; }
.overlay .body { flex: 1; min-height: 0; overflow: hidden; padding-top: 8px; position: relative; }
.overlay .h { color: var(--gold); font-size: 16px; margin: 0 0 6px; }
.overlay .h2 { color: #d8bf90; margin: 10px 0 4px; }
.overlay .dim { color: var(--dim); }
.overlay .small { font-size: 13px; }
.overlay .big { font-size: 16px; }
.overlay .bad { color: #ff7a66; }
.overlay .up { color: #7fe07f; }
.overlay .down { color: #ff7a66; }
.overlay .hint { color: var(--dim); padding: 12px; }
.overlay .sep { height: 1px; background: var(--line); margin: 6px 0; }
.overlay .col { min-width: 0; min-height: 0; overflow-y: auto; overflow-x: hidden; padding-right: 8px; }
.overlay * { scrollbar-width: thin; scrollbar-color: #5a4430 transparent; }
.overlay ::-webkit-scrollbar { width: 6px; height: 6px; }
.overlay ::-webkit-scrollbar-thumb { background: #5a4430; border-radius: 3px; }
.overlay ::-webkit-scrollbar-track { background: transparent; }
.overlay .panel { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 10px; }

/* 아이템 칸 (아이콘만) */
.overlay .cell {
  position: relative; width: var(--cell); height: var(--cell); margin: 0; padding: 0; min-height: 0;
  background: #1a1411; border: 1px solid #3a2c22; border-radius: 6px;
  display: flex; align-items: center; justify-content: center; overflow: hidden;
}
.overlay .cell.g-rare { background: #2a2410; }
.overlay .cell.g-unique { background: #2e1e0c; }
.overlay .cell.g-set { background: #0f2a14; }
.overlay .cell.sel { outline: 3px solid #fff0c0; outline-offset: -1px; }
.overlay .cell .icon { width: 88%; height: 88%; pointer-events: none; }
.overlay .q-perfect { color: #ffe060; font-weight: bold; text-shadow: 0 0 6px #ffb000; }
.overlay .cell .mark { position: absolute; right: 2px; bottom: 0; font-size: 13px; font-weight: bold; text-shadow: 0 0 3px #000, 0 0 3px #000; }
.overlay .cell .mark.up { color: #50ff60; }
.overlay .cell .mark.mixed { color: #ffd040; }
.overlay .cell .lock { position: absolute; left: 2px; bottom: 0; font-size: 12px; }
.overlay .bagtools { float: right; display: inline-flex; gap: 4px; }
.overlay .loadouts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-top: 6px; }
.overlay .loadouts .lo { display: inline-flex; gap: 4px; align-items: center; margin-right: 8px; }
.overlay .stabs { display: flex; gap: 4px; margin-bottom: 6px; }
.overlay .stabs button { padding: 4px 10px; min-height: 0; margin: 0; font-size: 14px; }
.overlay button.mini { padding: 3px 8px; font-size: 13px; min-height: 0; margin: 0; }
.overlay .bulk { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 6px 0; padding: 6px; border: 1px solid #4a3424; border-radius: 8px; background: #120c09; }
.overlay .bulk .chips { display: flex; gap: 4px; flex-wrap: wrap; }
.overlay .bulk .chip { padding: 4px 8px; font-size: 13px; min-height: 0; margin: 0; border-color: #3a2c22; color: #8a7a68; }
.overlay .bulk .chip.on { border-color: var(--gc); color: var(--gc); background: #221810; box-shadow: inset 0 0 0 1px var(--gc); }
.overlay .bulk > button { padding: 6px 12px; min-height: 0; margin: 0; }
.overlay .cell .enh { position: absolute; right: 3px; top: 1px; font-size: 12px; color: #fff; text-shadow: 0 0 3px #000, 0 0 3px #000; }
.overlay .slotname { font-size: 11px; color: #6a5a48; line-height: 1.1; }
.overlay .invgrid { display: grid; grid-template-columns: repeat(6, var(--cell)); gap: 4px; max-height: calc(100vh - 110px); overflow-y: auto; padding-right: 4px; }
.overlay .shopgrid { display: grid; grid-template-columns: repeat(4, var(--cell)); gap: 4px; }
.overlay .stashgrid { display: grid; grid-template-columns: repeat(6, var(--cell)); gap: 4px; }
.overlay .invgrid.g5 { grid-template-columns: repeat(5, var(--cell)); gap: 5px; }
.overlay .eqrow { display: grid; grid-template-columns: repeat(5, var(--cell)); gap: 4px; margin-bottom: 8px; }
.overlay .mats { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 8px; }
.overlay .mats span { display: flex; align-items: center; gap: 3px; }
.overlay .mats img { width: 26px; height: 26px; object-fit: contain; }

/* 강화 빛: 무기 = 실루엣 발광 (단계별 색) */
.overlay .glow4 { filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 5px #b8c8ff); }
.overlay .glow6 { filter: drop-shadow(0 0 3px #5aa0ff) drop-shadow(0 0 8px #3070ff); }
.overlay .glow8 { animation: pulse8 1.1s ease-in-out infinite; }
.overlay .glow9 { animation: pulse9 0.9s ease-in-out infinite; }
.overlay .glow10 { animation: pulse10 1.1s ease-in-out infinite; }
@keyframes pulse10 { 0%,100% { filter: drop-shadow(0 0 3px #ffc030) drop-shadow(0 0 7px #e09010); } 50% { filter: drop-shadow(0 0 8px #ffe080) drop-shadow(0 0 16px #ffb020); } }
@keyframes pulse8 { 0%,100% { filter: drop-shadow(0 0 3px #b050ff) drop-shadow(0 0 6px #8030ff); } 50% { filter: drop-shadow(0 0 7px #d080ff) drop-shadow(0 0 14px #a040ff); } }
@keyframes pulse9 { 0%,100% { filter: drop-shadow(0 0 3px #ff3050) drop-shadow(0 0 7px #ff1030); } 50% { filter: drop-shadow(0 0 8px #ff6070) drop-shadow(0 0 16px #ff2040); } }
/* 방어구 = 부위마다 빛이 스쳐 지나감 (단계별 색·빈도) */
.overlay .cell:has(.shine4)::after, .overlay .cell:has(.shine6)::after, .overlay .cell:has(.shine8)::after, .overlay .cell:has(.shine9)::after,
.overlay .forge:has(.shine4)::after, .overlay .forge:has(.shine6)::after, .overlay .forge:has(.shine8)::after, .overlay .forge:has(.shine9)::after,
.overlay .tt-iconwrap:has(.shine4)::after, .overlay .tt-iconwrap:has(.shine6)::after, .overlay .tt-iconwrap:has(.shine8)::after, .overlay .tt-iconwrap:has(.shine9)::after,
.overlay :is(.cell, .forge, .tt-iconwrap):has(.shine10)::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.7) 50%, transparent 65%);
  background-size: 300% 100%; background-position: 150% 0;
  animation: shine 2.2s linear infinite;
}
.overlay :is(.cell, .forge, .tt-iconwrap):has(.shine6)::after { animation-duration: 1.6s; background-image: linear-gradient(115deg, transparent 35%, rgba(120,180,255,0.85) 50%, transparent 65%); }
.overlay :is(.cell, .forge, .tt-iconwrap):has(.shine8)::after { animation-duration: 1.15s; background-image: linear-gradient(115deg, transparent 35%, rgba(210,130,255,0.9) 50%, transparent 65%); }
.overlay :is(.cell, .forge, .tt-iconwrap):has(.shine9)::after { animation-duration: 0.9s; background-image: linear-gradient(115deg, transparent 35%, rgba(255,90,110,0.95) 50%, transparent 65%); }
.overlay :is(.cell, .forge, .tt-iconwrap):has(.shine10)::after { animation-duration: 1s; background-image: linear-gradient(115deg, transparent 32%, rgba(255,210,80,0.95) 50%, transparent 68%); }
@keyframes shine { 0% { background-position: 150% 0; } 40%, 100% { background-position: -50% 0; } }

/* 툴팁 */
.overlay .tt { background: var(--panel); border: 1px solid var(--line); border-radius: 8px; padding: 10px 12px; margin-bottom: 8px; }
.overlay .tt-title { color: var(--dim); font-size: 13px; }
.overlay .tt-head { display: flex; gap: 10px; align-items: center; margin-bottom: 6px; }
.overlay .tt-iconwrap { position: relative; width: 52px; height: 52px; flex: none; border-radius: 6px; overflow: hidden; background: #0d0a08; }
.overlay .tt-icon { width: 100%; height: 100%; }
.overlay .tt-name { font-size: 18px; }
.overlay .cmp { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 6px; }
.overlay .cmp > div { background: #120c09; border: 1px solid #3a2a1c; border-radius: 8px; padding: 6px 8px; min-width: 0; }
.overlay .cmp .h2 { margin: 0 0 4px; }
.overlay .cmp .nx { border-color: #4a6a3a; }
.overlay .cmp .chg { color: #90ff90; font-weight: bold; }
.overlay .tt-head .learnbtn { flex: none; align-self: center; padding: 8px 12px; font-size: 15px; white-space: nowrap; max-width: 46%; overflow: hidden; text-overflow: ellipsis; }
.overlay .tt-head .learnbtn:disabled { font-size: 12px; white-space: normal; }
.overlay .enhtxt { color: #fff; }
.overlay .tt-sub { color: var(--dim); font-size: 13px; }
.overlay .aff { color: #9cc0ff; }
.overlay .a-skill { color: #ff7a66; }
.overlay .a-dmg { color: #74b0ff; }
.overlay .a-heal { color: #74e07e; }
.overlay .a-def { color: #c4ccd6; }
.overlay .a-stat { color: #f2c464; }
.overlay .a-util { color: #cf9cff; }
.overlay .amax { color: var(--dim); font-size: 12px; white-space: nowrap; }
.overlay .amax.good { color: #f2d27a; }
.overlay .a-best, .overlay .a-best .amax { color: #ffdf6e; text-shadow: 0 0 6px rgba(255, 190, 60, 0.75); }
.overlay .setname { color: #5fe87a; }
.overlay .set-on { color: #8ff0a0; }
.overlay .diff { margin: 4px 0 8px; }
.overlay .btns { display: flex; flex-wrap: wrap; margin: 4px 0; align-items: center; }
.overlay .milestone { color: #f0c070; margin-top: 6px; }
.overlay .result { margin: 8px 0; padding: 10px; border: 1px solid var(--line); border-radius: 8px; background: #1a1210; font-size: 16px; }

/* 팝업 */
.overlay .popup-bg { position: absolute; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; z-index: 10; }
.overlay .popup.wide { width: min(780px, 97%); }
.overlay .cmp2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.overlay .cmp2 > div { border: 1px solid var(--line); border-radius: 8px; padding: 6px 8px; background: #17110e; }
.overlay .csum { display: flex; flex-wrap: wrap; gap: 6px 14px; margin: 2px 0 8px; font-size: 17px; font-weight: bold; }
.overlay .csum .up { color: #7ee07e; } .overlay .csum .down { color: #ff7a6a; }
.overlay .popup-body { font-size: 16px; }
.overlay .popup { width: min(460px, 92%); max-height: 96%; display: flex; flex-direction: column; background: #120e0c; border: 1px solid #6a5034; border-radius: 10px; box-shadow: 0 6px 30px #000; }
.overlay .popup-body { overflow-y: auto; padding: 10px 12px 0; }
.overlay .popup-btns { display: flex; flex-wrap: wrap; justify-content: flex-end; padding: 6px 8px; border-top: 1px solid var(--line); }

/* 가방: 캐릭터 + 장비 칸 | 가방 */
.overlay .bag { display: grid; grid-template-columns: auto auto; gap: 18px; height: 100%; justify-content: center; }
.overlay .doll { display: grid; grid-template-columns: var(--cell) minmax(120px, 1fr) var(--cell); grid-template-rows: repeat(5, var(--cell)); gap: 6px 8px; align-items: center; }
.overlay .doll .portrait { grid-column: 2; grid-row: 1 / span 4; width: 100%; height: 100%; min-height: 0; }
.overlay .doll .dollbot { justify-self: center; }
/* 초상화 + 강화 반짝임 층 (모든 층이 같은 크기·같은 맞춤이라 겹쳐진다) */
.pwrap { position: relative; overflow: hidden; }
.pwrap > img, .pwrap > .psheen { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
/* 사람 그림: 칸 높이에 맞춰 가운데 아래에 (가로세로 비율은 그림마다 style 로). .hlive 가 몸·무기·강화 빛을 통째로 숨쉬게 (축 = 발) */
.pwrap > .hlive { position: absolute; inset: 0; transform-origin: 50% 95%; animation: hlive ${HERO_BREATH.sec * 2}s linear infinite; }
@keyframes hlive { ${BREATH_FRAMES} }
.hlive > .hstrip { position: absolute; bottom: 0; left: 50%; height: 100%; aspect-ratio: 3 / 4; transform: translateX(-50%); background-repeat: no-repeat; background-size: 100% 100%; }
/* 강화 빛 층 (무기·보조 외곽선 / 방어구 부위 빛 띠) */
.hlive > .hstrip.hsweep { background-image: linear-gradient(115deg, transparent 46.4%, var(--c) 49.1%, var(--h) 50%, var(--c) 50.9%, transparent 53.6%); background-size: 300% 100%; }
.hlive > .hstrip.hrest { animation: hrest 2s ease-in-out infinite; }
.hlive > .hstrip.hsweep, .hlive > .hstrip.hrest { -webkit-mask-image: var(--m); mask-image: var(--m); -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat; -webkit-mask-size: 100% 100%; mask-size: 100% 100%; mix-blend-mode: screen; pointer-events: none; }
/* 지나가는 빛은 명암 가림막을 두 번 겹쳐 필드만큼 또렷하게 */
.hlive > .hstrip.hsweep { -webkit-mask-image: var(--m), var(--m); mask-image: var(--m), var(--m); mix-blend-mode: plus-lighter; }
.hlive > .hstrip.hwglow { pointer-events: none; }
@keyframes hsweep { 0% { background-position: 90% 0; } ${ARMOR_SHINE.pass * 100}%, 100% { background-position: 10% 0; } }
@keyframes hrest { 0%, 100% { opacity: ${1 - ARMOR_SHINE.breath.amp}; } 50% { opacity: 1; } }
@keyframes hpulse { 0%, 100% { opacity: 0.6; } 50% { opacity: 1; } }
.pwrap > .pglow { mix-blend-mode: screen; opacity: 0.25; animation: pglow 2s ease-in-out infinite; }
.pwrap > .pglow.arm { animation-name: pglowArm; }
.pwrap > .pglow.wpn { animation-name: pglowWpn; }
.pwrap > .psheen.arm { opacity: 0.35; }
.pwrap > .psheen.plain { opacity: 0.45; }
.pwrap > .psheen {
  background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.95) 50%, transparent 65%) no-repeat;
  background-size: 250% 100%;
  -webkit-mask-size: contain; mask-size: contain; -webkit-mask-position: center; mask-position: center; -webkit-mask-repeat: no-repeat; mask-repeat: no-repeat;
  mix-blend-mode: screen; animation: psheen 2.8s linear infinite;
}
@keyframes pglow { 0%, 100% { opacity: 0.2; } 50% { opacity: 0.7; } }
@keyframes pglowArm { 0%, 100% { opacity: 0.05; } 50% { opacity: 0.22; } }
@keyframes pglowWpn { 0%, 100% { opacity: 0.45; } 50% { opacity: 1; } }
@keyframes psheen { 0% { background-position: 140% 0; } 60%, 100% { background-position: -40% 0; } }
.overlay .quick { display: grid; grid-template-columns: repeat(2, auto); gap: 2px 14px; margin-top: 8px; font-size: 14px; }
.overlay .quick b { color: #fff0d0; font-weight: normal; }

/* 능력치 */
.overlay .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; height: 100%; overflow-y: auto; }
.overlay .statrow { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px solid #241a14; }
.overlay .plus { min-width: 48px; }
.overlay .setgrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 0 24px; }
.overlay .setrow { display: flex; justify-content: space-between; align-items: center; gap: 10px; min-height: 40px; border-bottom: 1px solid #23201c; }
.overlay .setrow > span:first-child { white-space: nowrap; }
.overlay .setrow i { display: block; font-style: normal; font-size: 12px; color: var(--dim); }
.overlay .setrow .ctl button { white-space: nowrap; flex: none; }
.overlay .setrow .ctl { display: flex; gap: 4px; align-items: center; justify-content: flex-end; }
.overlay .setrow input { width: 150px; }
.overlay .setrow .mini, .overlay .setfoot .mini { min-height: 32px; }
.overlay .setfoot { gap: 6px; margin-top: 12px; }
.overlay .kv { display: flex; justify-content: space-between; padding: 3px 0; border-bottom: 1px solid #1e1612; gap: 8px; }

/* 스킬 테크트리 */
.overlay .skills { display: grid; grid-template-columns: auto 1fr; gap: 16px; height: 100%; }
.overlay .techtree { overflow-y: auto; }
.overlay .trees { display: flex; gap: 8px; }
.overlay .tree { display: flex; flex-direction: column; align-items: center; min-width: calc(var(--node) + 26px); }
.overlay .treegrid { position: relative; display: grid; grid-template-rows: repeat(6, var(--node)); row-gap: min(22px, 4.5vh); justify-items: center; }
.overlay .rowlabels .treegrid { justify-items: end; }
.overlay .rowlabel { align-self: center; color: #5a4a3a; font-size: 13px; white-space: nowrap; }
.overlay .rowlabel.reached { color: #d8bf90; }
.overlay .node { position: relative; width: var(--node); height: var(--node); margin: 0; padding: 0; border-radius: 50%; border: 2px solid #4a3424; background: #0e0a08; overflow: visible; z-index: 1; min-height: 0; }
.overlay .node img { width: 100%; height: 100%; border-radius: 50%; display: block; filter: grayscale(0.8) brightness(0.72); }
.overlay .node.learned img, .overlay .node.can img { filter: none; }
.overlay .node.learned { border-color: #c89a5a; }
.overlay .node.can { border-color: #ffd070; box-shadow: 0 0 8px #ffb040; animation: canpulse 1.4s ease-in-out infinite; }
@keyframes canpulse { 50% { box-shadow: 0 0 16px #ffc860; } }
.overlay .node.locked { opacity: 0.6; }
.overlay .node.sel { outline: 3px solid #fff; outline-offset: 2px; }
.overlay .node .lv { position: absolute; right: -11px; bottom: -9px; min-width: 22px; padding: 0 4px; border-radius: 11px; background: #1a0e08; border: 1px solid #c89a5a; color: #fff0d0; font-size: 13px; line-height: 20px; }
.overlay .node .lv:empty { display: none; }
.overlay .node .slotno { position: absolute; left: -11px; top: -9px; width: 20px; height: 20px; border-radius: 50%; background: #c89a5a; color: #1a0a00; font-size: 12px; line-height: 20px; }
.overlay .node .pluscorner { position: absolute; right: -11px; top: -9px; width: 22px; height: 22px; border-radius: 50%; background: #ffc060; color: #1a0a00; font-weight: bold; line-height: 22px; font-size: 16px; }
.overlay .link { position: absolute; left: 50%; width: 4px; margin-left: -2px; background: #3a2a20; z-index: 0; }
.overlay .link.on { background: #c89a5a; box-shadow: 0 0 4px #c89a5a; }
/* 각성기: 세 갈래 아래 가운데 */
.overlay .awrow { position: relative; display: flex; align-items: center; gap: 14px; margin: 18px 0 0; padding: 16px 0 18px calc(88px + var(--node) * 0.925); border-top: 1px solid #3a2a1c; }
.overlay .awrow .rowlabel { position: absolute; left: 0; }
.overlay .node.aw { width: calc(var(--node) * 1.15); height: calc(var(--node) * 1.15); border-width: 3px; }
.overlay .node.aw.learned { border-color: #ffc850; box-shadow: 0 0 12px #c8801880; }
.overlay .awname { display: flex; flex-direction: column; color: #8a7a60; font-size: 13px; line-height: 1.35; text-align: left; }
.overlay .awname b { color: #e8cf98; font-size: 16px; }
/* 스킬 설명 위쪽 버튼 칸 4개: 칸에 든 스킬 그림 + 번호 (지금 스킬이 든 칸은 금빛) */
.overlay .slotrow { display: flex; align-items: center; gap: 6px; margin: 8px 0 6px; flex-wrap: nowrap; }
.overlay .slotrow .slotbtn { position: relative; flex: 0 1 44px; min-width: 30px; width: auto; height: auto; aspect-ratio: 1; min-height: 0; padding: 0; border-radius: 50%; border: 2px solid #4a3424; background: #0e0a08; overflow: visible; }
.overlay .slotrow .slotbtn img { width: 100%; height: 100%; border-radius: 50%; display: block; }
.overlay .slotrow .slotbtn.on { border-color: #ffd070; box-shadow: 0 0 10px #ffb040; }
.overlay .slotrow .slotbtn .no { position: absolute; left: -6px; top: -6px; width: 22px; height: 22px; border-radius: 50%; background: #c89a5a; color: #1a0a00; font-size: 13px; line-height: 22px; text-align: center; }
.overlay .slotrow > span { flex: none; white-space: nowrap; }
.overlay .slotrow .slotbtn .x { position: absolute; right: -6px; top: -6px; width: 22px; height: 22px; border-radius: 50%; background: #5a1a12; border: 1px solid #c86a50; color: #ffd8c8; font-size: 15px; line-height: 20px; text-align: center; }
.overlay .sk-name, .overlay .sk-name + .tt-sub { word-break: keep-all; }
/* 좁은 화면: 이름 칸이 140px 보다 좁아지면 배우기·레벨업 버튼이 아래 줄로 (이름이 쪼개지지 않게) */
.overlay .sk-head { flex-wrap: wrap; }
.overlay .sk-head .learnbtn { max-width: none; margin-left: auto; padding: 5px 8px; font-size: 14px; }

/* 상점·창고·대장간 */
.overlay .shop { display: grid; grid-template-columns: auto auto; gap: 18px; height: 100%; justify-content: center; }
.overlay .goods { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid #241a14; }
.overlay .quest { margin: 0 0 10px; padding: 8px 10px; border: 1px solid #5a4430; border-radius: 6px; background: #17110d; }
.overlay .quest.ready { border-color: #c09040; box-shadow: 0 0 10px #c0904033 inset; }
.overlay .quest.done { opacity: 0.55; padding: 4px 10px; }
.overlay .quest .say { font-style: italic; color: #d8c8a8; margin: 4px 0 6px; line-height: 1.45; }
.overlay .rankrow { display: flex; align-items: center; gap: 10px; padding: 7px 8px; border-bottom: 1px solid #26221e; }
.overlay .rankrow.me { background: rgba(216,168,80,0.16); }
.overlay .rankrow .no { width: 26px; text-align: center; }
.overlay .rankrow .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
/* 명예의 단상: 사람 | 한마디 + 장비 */
.overlay .phero { display: grid; grid-template-columns: minmax(120px, 230px) minmax(0, 520px); gap: 16px; height: 100%; justify-content: center; }
.overlay .phero .portrait { height: 100%; max-height: 340px; }
.overlay .phero .say { font-style: italic; color: #e8d8b4; font-size: 17px; margin: 2px 0 8px; }
.overlay .pgear { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; margin-bottom: 8px; }
.overlay .pgear > div { display: flex; align-items: center; gap: 8px; min-width: 0; }
.overlay .pgear img { width: 34px; height: 34px; flex: none; }
.overlay .goods img { width: 40px; height: 40px; object-fit: contain; }
.overlay .goods > div { flex: 1; }
.overlay .chk { display: flex; align-items: center; gap: 8px; margin: 8px 0; font-size: 15px; }
.overlay .chk input { width: 22px; height: 22px; }
.overlay input[type=range] { accent-color: #c89a5a; height: 28px; }
.overlay .affixlist { display: flex; flex-direction: column; }
.overlay .affix { text-align: left; }
.overlay .smith { width: min(380px, 44vw); }
.overlay .wplist { max-width: 460px; margin: 0 auto; display: flex; flex-direction: column; height: 100%; overflow-y: auto; padding-bottom: 20px; }
.overlay .wp { font-size: 17px; padding: 12px; text-align: left; }

/* 강화 연출: 화면 전체를 덮음 (forgeStage.ts) */
#forgeshow { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 8; touch-action: none; }
/* 대장간 연출 */
/* 강화 화면 (모루 카드): 위 아이템 | 가운데 성공·실패·비용 | 보호 | 결과 | 꽉 찬 버튼 */
.overlay .anvil { display: flex; flex-direction: column; gap: 6px; max-width: 440px; margin: 0 auto; }
.overlay .av-top { display: flex; gap: 12px; align-items: center; }
.overlay .anvil .forge { width: 88px; height: 88px; margin: 0; flex: none; }
.overlay .av-info { flex: 1; min-width: 0; }
.overlay .av-step { font-size: 17px; color: #c8b898; }
.overlay .av-step b { color: #ffd070; font-size: 20px; }
.overlay .enh-intro { line-height: 1.45; }
.overlay .enh-intro p { margin: 8px 0; }
.overlay .enh-intro button { display: block; margin: 8px 0; }
.overlay .enh-guard { display: flex; align-items: center; gap: 8px; margin-top: 6px; }
.overlay .enh-guard img { width: 26px; height: 26px; object-fit: contain; flex: none; }
.overlay .av-gain .h2 { display: none; }
.overlay .av-gain .kv { padding: 1px 0; border: 0; font-size: 14px; gap: 6px; }
.overlay .av-odds { display: grid; grid-template-columns: repeat(var(--n, 3), minmax(0, 1fr)); gap: 6px; }
.overlay .pill { display: flex; flex-direction: column; align-items: center; justify-content: center; line-height: 1.2; padding: 4px; border: 1px solid #3a2a1c; border-radius: 8px; background: #140e0b; min-width: 0; }
.overlay .pill small { font-size: 11px; color: #8a7a68; white-space: nowrap; }
.overlay .pill b { font-size: 18px; white-space: nowrap; }
.overlay .pill.ok b { color: #8fd08f; }
.overlay .pill.warn b { color: #e0b060; }
.overlay .pill.bad b { color: #e07060; }
.overlay .pill.bad { border-color: #6a2a20; }
.overlay .pill.safe b { color: #9ad0ff; }
.overlay .pill.safe { border-color: #35536a; }
.overlay .mv-now { color: #ff9a88; font-size: 14px; }
.overlay .mv-now.off { color: var(--dim); text-decoration: line-through; }
.overlay .mv-new { color: #ff9a88; font-weight: bold; font-size: 15px; }
.overlay .mvrow { display: flex; align-items: center; gap: 8px; padding: 5px 8px; border: 1px solid #2c241c; border-radius: 6px; cursor: pointer; }
.overlay .mvrow.on { border-color: #c8963c; background: rgba(200,140,40,0.16); }
.overlay .mvrow img { width: 34px; height: 34px; flex: none; }
.overlay .mvrow b { font-size: 14px; }
.overlay .av-guards { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; }
.overlay .av-guard { display: flex; align-items: center; gap: 6px; min-width: 0; padding: 4px 8px; border: 1px solid #3a2a1c; border-radius: 8px; background: #140e0b; line-height: 1.25; cursor: pointer; }
.overlay .av-guard.on { border-color: var(--g); background: #1c1612; }
.overlay .av-guard.none { opacity: 0.5; cursor: default; }
.overlay .av-guard input { flex: none; margin: 0; }
.overlay .av-guard img { width: 24px; height: 24px; flex: none; }
.overlay .av-guard span { display: flex; flex-direction: column; min-width: 0; }
.overlay .av-guard b { font-size: 14px; white-space: nowrap; }
.overlay .av-guard.on b { color: var(--g); }
.overlay .av-guard small { font-size: 11px; color: #8a7a68; white-space: nowrap; }
.overlay .anvil .result { margin: 0; padding: 1px 6px; font-size: 14px; text-align: center; }
.overlay .anvil .av-go { width: 100%; margin: 0; }
/* 결과 글과 강화 버튼은 화면이 낮아도 늘 보이게 */
.overlay .anvil .av-foot { position: sticky; bottom: 0; z-index: 1; display: flex; flex-direction: column; gap: 4px; background: #0d0c0b; }
.overlay .forge2 { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 12px; align-items: start; }
.overlay .forge2 .fr .result { margin: 6px 0 0; padding: 8px; font-size: 15px; }
.overlay .forge2 .fr .btns { margin-top: 6px; }
.overlay .forge2 .kv > span:first-child, .overlay .forge2 .chk { white-space: nowrap; }
.overlay .forge2 .kv > span:last-child { text-align: right; }
.overlay .forge { position: relative; width: 104px; height: 104px; margin: 4px auto; border-radius: 10px; background: radial-gradient(#3a1a0a, #0e0806); overflow: hidden; }
.overlay .bigicon { width: 100%; height: 100%; }
.overlay .bigenh { position: absolute; right: 6px; bottom: 2px; font-size: 22px; color: #fff; text-shadow: 0 0 4px #000; }
.overlay .forge.hit { animation: hit 0.3s ease-out; }
@keyframes hit { 0% { transform: translateY(0) scale(1); background: radial-gradient(#ff9040, #3a1a0a); } 30% { transform: translateY(4px) scale(0.96); } 100% { transform: none; } }
.overlay .forge.tense { animation: tense 0.7s linear; }
@keyframes tense { 0%,100% { transform: none; } 50% { transform: scale(1.05); filter: brightness(0.55); } }
.overlay .forge.success { animation: success 0.9s ease-out; }
@keyframes success { 0% { box-shadow: 0 0 0 #fff; background: radial-gradient(#fff8d0, #c08020); } 100% { box-shadow: 0 0 40px #ffd060; } }
.overlay .forge.golden { animation: golden 2.2s ease-out; overflow: visible; }
@keyframes golden { 0% { filter: brightness(1); box-shadow: 0 0 0 0 rgba(255,200,60,0); } 12% { filter: brightness(2.6) sepia(0.6); box-shadow: 0 0 40px 18px rgba(255,210,80,0.95), 0 0 160px 80px rgba(255,180,40,0.55); } 45% { filter: brightness(1.5); box-shadow: 0 0 30px 12px rgba(255,200,60,0.8), 0 0 110px 60px rgba(255,170,30,0.3); } 100% { filter: brightness(1); box-shadow: 0 0 0 0 rgba(255,200,60,0); } }
.overlay .result.gold10 { color: #ffd860; text-shadow: 0 0 10px rgba(255,190,50,0.8); }
.overlay .forge.guard { animation: guard 0.9s ease-out; }
@keyframes guard { 0% { box-shadow: 0 0 0 3px var(--g), 0 0 36px 12px var(--g); filter: brightness(1.8); } 45% { box-shadow: 0 0 0 2px var(--g), 0 0 20px 4px var(--g); filter: brightness(1.15); } 100% { box-shadow: 0 0 0 1px transparent; filter: none; } }
.overlay .forge.fail { animation: fail 0.6s; filter: grayscale(0.6); }
@keyframes fail { 20%, 60% { transform: translateX(-5px); } 40%, 80% { transform: translateX(5px); } }
.overlay .forge.destroy { animation: destroy 0.9s forwards; }
@keyframes destroy { 0% { filter: brightness(2); } 100% { transform: scale(1.4) rotate(8deg); opacity: 0; filter: blur(4px) brightness(0.3) sepia(1) hue-rotate(-30deg); } }

/* 타이틀 (캐릭터 선택) */
#title { align-items: center; justify-content: safe center; overflow-y: auto; background: radial-gradient(#1a0806, #030202); }
#title .logo { font-size: 46px; color: #d8c090; text-shadow: 0 0 14px #a01810, 0 2px 0 #000; letter-spacing: 6px; margin-bottom: 4px; }
#title .sub { color: #8a7458; margin-bottom: 18px; }
#title .slots { display: flex; gap: 10px; flex-wrap: nowrap; justify-content: center; max-width: 100%; }
#title .slot { width: min(236px, calc((100vw - 44px) / 3)); flex: none; min-width: 0; min-height: 160px; padding: 10px; border: 1px solid #4a3424; border-radius: 10px; background: #15100d; display: flex; flex-direction: column; gap: 6px; }
#title .slot.empty { align-items: center; justify-content: center; color: #8a7458; }
#title .slot .nm { font-size: 19px; color: #f6e2b8; }
#title .slot .who { display: flex; gap: 8px; align-items: center; }
#title .slot .who .pt { width: 52%; height: auto; aspect-ratio: 3 / 4; flex: none; object-fit: contain; background: radial-gradient(circle at 50% 60%, #2a1a12, #0c0806 70%); border: 1px solid #3a2a1c; border-radius: 8px; }
#title .slot .who .info { display: flex; flex-direction: column; gap: 3px; min-width: 0; }
#title .slot .who .info > div { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
#title .slot .who .info > div:nth-child(2), #title .slot .who .info > div:nth-child(3) { font-size: 15px; }
#title .slot .who .info > div:nth-child(3) { white-space: normal; }
@media (max-height: 440px) { #title .logo { font-size: 32px; } #title .sub { margin-bottom: 8px; } }
@media (max-width: 600px) { #title .slot .who { flex-direction: column; align-items: stretch; } #title .slot .who .pt { width: 100%; } #title .slot { padding: 6px; } }
#title input { font-family: serif; font-size: 17px; padding: 10px; background: #0e0a08; color: #f6e2b8; border: 1px solid #6a5034; border-radius: 6px; width: 240px; }
#title .classes { display: flex; gap: 8px; flex-wrap: nowrap; justify-content: center; margin: 6px 0; }
#title .cls { width: min(168px, calc((100vw - 48px) / 5)); flex: none; min-width: 0; min-height: 0; margin: 0; padding: 0 0 2px; display: flex; flex-direction: column; align-items: center; gap: 2px; }
#title .cls .cpt { height: min(230px, calc(100vh - 192px)); min-height: 90px; width: 100%; background: radial-gradient(ellipse at 50% 78%, #6a3c1c, #2c1a10 48%, #100a07 82%); filter: brightness(0.85) saturate(0.8); transition: filter 0.2s; }
#title .cls .cpt .hstrip { filter: brightness(1.4); }
#title .cls.on .cpt { filter: brightness(1.1); }
#title .cls b { font-size: 16px; }
#title .cls.on { border-color: #ffd070; color: #fff0d0; }
#title.making .logo, #title.making .sub { display: none; }
#title.making .h { margin: 0; font-size: 19px; color: #d8c090; }
#title .cdesc { color: #c8b490; font-size: 15px; margin: 2px 0 6px; }
#title .mk { display: flex; gap: 8px; align-items: center; justify-content: center; }
#title .mk input { width: min(240px, 34vw); height: 42px; padding: 0 10px; box-sizing: border-box; }
#title .mk button { margin: 0; padding: 0 8px; min-height: 42px; height: 46px; min-width: 84px; }
#title .diff { display: flex; gap: 4px; }
#title .diff button { flex: 1; padding: 4px 6px; font-size: 13px; min-height: 0; }
#title .acts { display: flex; gap: 6px; }
#title .acts button { padding: 7px 8px; font-size: 15px; min-height: 0; }
#title .acts button.main { flex: 2; }
#title .acts button.del { flex: 1; font-size: 13px; color: #a09080; }
#title .diff button.on { border-color: #ff8060; color: #ffc0a0; background: #3a1410; }

/* ═════════ 돌·뼈 테마 (유저 결정 "나": 검은 돌 + 뼈) ═════════
   모든 창·버튼·칸이 같은 재료. 창 테두리·버튼·바로가기·아이콘은 유저가 만든 AI 그림 (art_src/ui → tools/blender/cutout.py).
   배치 규칙 (유저 결정): 왼쪽 = 상대 쪽 (상점·창고·화로·능력치·스킬 트리), 오른쪽 = 내 가방 — 어느 창이든 같은 자리·같은 크기. */
.overlay {
  background: radial-gradient(ellipse at 50% 40%, rgba(14,12,11,0.82), rgba(3,2,2,0.94));
  color: #e2d9c6;
  --line: #2e2a26;
  --gold: #d9c9a3;
  --dim: #968c7a;
  --panel: #121110;
  --bone: #cbbd9a;
  --ember: #c0583a;
  --cell: min(64px, 12.4vh, calc((50vw - 120px) / 6.4));
}
.overlay .stone, .overlay .bag > .col, .overlay .stats > .col, .overlay .skills > *, .overlay .shop > .col, .overlay .wplist, .overlay .col.single,
.overlay .tt, .overlay .popup, .overlay .quest, .overlay .result, .overlay .bulk, .overlay .panel, .overlay .cmp > div, .overlay .cmp2 > div {
  border: 9px solid transparent;
  border-radius: 0;
  border-image: url(${UI}ui_panel.png${V}) 64 / 21px stretch;
  background: ${STONE};
  background-clip: padding-box;
}
.overlay .tt, .overlay .quest, .overlay .result, .overlay .bulk, .overlay .cmp > div, .overlay .cmp2 > div { border-width: 6px; border-image-width: 15px; }
/* 두 칸 고정: 왼쪽·오른쪽 같은 너비, 위아래 꽉 */
.overlay .bag, .overlay .stats, .overlay .skills, .overlay .shop {
  display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 10px; height: 100%; justify-content: stretch; overflow: hidden;
}
.overlay .bag > .col, .overlay .stats > .col, .overlay .skills > *, .overlay .shop > .col { height: 100%; overflow-y: auto; padding: 4px 8px; width: auto; }
.overlay .smith { width: auto; }
.overlay .col.single, .overlay .wplist { max-width: 760px; margin: 0 auto; height: 100%; padding: 4px 10px; }
.overlay .invgrid { grid-template-columns: repeat(6, var(--cell)); max-height: none; overflow: visible; }
.overlay .invgrid.g5 { grid-template-columns: repeat(6, var(--cell)); }
/* 위 띠 */
.overlay .top { border: 6px solid transparent; border-image: url(${UI}ui_panel.png${V}) 64 / 15px stretch; background: ${STONE}; background-clip: padding-box; padding: 0 6px; margin-bottom: 4px; }
.overlay .title, .overlay .h { color: var(--gold); letter-spacing: 1px; text-shadow: 0 1px 0 #000; }
.overlay .h2 { color: var(--bone); }
.overlay .gold { color: #e0b860; }
/* 버튼: 돌판 / 주요 버튼·고른 탭 = 피가 밴 돌 */
.overlay button {
  border: solid transparent; border-width: 8px 18px; border-radius: 0;
  border-image: url(${UI}ui_btn.png${V}) 30 80 fill / 8px 18px stretch;
  background: none; color: #e6dcc6; padding: 2px 4px; text-shadow: 0 1px 1px #000;
}
.overlay button:active { filter: brightness(1.35); background: none; }
.overlay button:disabled { filter: grayscale(0.8) brightness(0.55); color: #8a8070; background: none; border-color: transparent; }
.overlay button.main, .overlay .tab.on { border-image-source: url(${UI}ui_btn_main.png${V}); color: #fff0dc; background: none; border-color: transparent; }
.overlay .tab { border-color: transparent; background: none; color: #b8ad98; }
.overlay button.mini, .overlay .stabs button, .overlay .bulk .chip, .overlay .bulk > button { border-width: 6px 13px; border-image-width: 6px 13px; padding: 0 2px; }
/* 강화 완성 옵션: +9 금색, +8 옅은 금색 */
.overlay .enh-full { color: #f0c860; text-shadow: 0 0 6px rgba(240,180,60,0.5); }
.overlay .enh-taste { color: #c8b07a; }
/* 웨이포인트 줄: 세로로 쌓인 목록에서 버튼이 눌려 줄어들면 글씨가 아래로 삐져나옴 → 줄어들지 않게, 글씨는 가운데 */
.overlay .wplist .wp { flex: none; display: flex; align-items: center; min-height: 42px; padding: 0 14px; line-height: 1.2; }
.overlay .bulk .chip.on { box-shadow: none; color: var(--gc); filter: brightness(1.2); }
/* 아이템 칸: 움푹 들어간 돌 + 모서리 뼈 마디. 등급은 안쪽 빛깔로 */
.overlay .cell { border: none; border-radius: 0; background: url(${UI}ui_cell.png${V}) center / 100% 100% no-repeat, radial-gradient(#141210, #070605); }
/* 레어: 보통과 잘 구분되게 (유저: 거의 안 보임) 노란빛 + 안쪽 테 */
.overlay .cell.g-rare { box-shadow: inset 0 0 18px rgba(240,205,60,0.6), inset 0 0 0 2px rgba(230,195,60,0.6); background-color: transparent; }
/* 유니크: 레어(노랑)와 헷갈려서 (유저) 진한 주황빛 + 안쪽 테 */
.overlay .cell.g-unique { box-shadow: inset 0 0 20px rgba(255,100,20,0.75), inset 0 0 0 2px rgba(255,130,40,0.75); }
.overlay .cell.g-set { box-shadow: inset 0 0 18px rgba(60,210,90,0.6), inset 0 0 0 2px rgba(70,200,100,0.6); }
.overlay .cell.g-rare, .overlay .cell.g-unique, .overlay .cell.g-set { background: url(${UI}ui_cell.png${V}) center / 100% 100% no-repeat, radial-gradient(#181512, #070605); }
.overlay .cell.sel { outline: 2px solid var(--bone); outline-offset: -3px; }
/* 세트 표시 (왼쪽 위): 세트마다 글자·색이 다름, 숫자 = 지금 낀 개수 */
.overlay .cell .setmark { position: absolute; left: 2px; top: 2px; padding: 0 3px; font-size: 11px; line-height: 15px; font-weight: bold; color: var(--sc); background: rgba(8,6,5,0.82); border: 1px solid var(--sc); border-radius: 3px; }
.overlay .cell .setmark b { margin-left: 2px; color: #fff; }
/* 첫 강화 선물 */
.overlay .av-gift { margin: 6px 0; padding: 8px 10px; border: 1px solid #c8963c; border-radius: 6px; background: rgba(200,140,40,0.14); color: #ffd890; text-align: center; }
/* 처음 안내 따라 하기: 누를 곳만 뚫린 어둠 */
#floorprize { position: fixed; left: 0; right: 0; top: 34%; z-index: 4; pointer-events: none; padding: 14px 0 12px; text-align: center; font-family: serif; font-size: 18px; color: #ffe2a0; text-shadow: 0 1px 4px #000; background: linear-gradient(90deg, transparent, rgba(8,4,12,0.88) 26%, rgba(8,4,12,0.88) 74%, transparent); opacity: 0; animation: floorprize 4.6s ease both; }
#floorprize p { display: flex; justify-content: center; gap: 26px; margin: 8px 0; font-size: 24px; color: #fff0d0; }
#floorprize span { display: flex; align-items: center; gap: 8px; }
#floorprize img { width: 38px; height: 38px; object-fit: contain; }
#floorprize small { font-size: 16px; color: #d8b0ff; }
@keyframes floorprize { 0%, 100% { opacity: 0; } 12%, 84% { opacity: 1; } }
.spotlay { position: fixed; inset: 0; z-index: 9; pointer-events: none; font-family: serif; }
.spotlay i { position: absolute; background: rgba(4,3,2,0.74); pointer-events: auto; }
.spotlay .ring { position: absolute; border: 3px solid #ffd060; border-radius: 8px; box-sizing: border-box; animation: coachring 0.8s ease-in-out infinite alternate; }
.spotlay .say { position: absolute; pointer-events: auto; display: flex; align-items: center; gap: 10px; width: max-content; max-width: min(92vw, 560px); box-sizing: border-box; padding: 11px 14px; background: linear-gradient(#3a2a1b, #281c12); border: 2px solid #e8b050; border-radius: 8px; box-shadow: 0 4px 22px rgba(0,0,0,0.8); color: #fff3dc; font-size: 18px; line-height: 1.4; word-break: keep-all; text-wrap: balance; }
.spotlay .say b { color: #ffd060; }
.spotlay .say button { flex: none; font-family: serif; font-size: 14px; color: #b0a090; background: #241a13; border: 1px solid #5a4430; border-radius: 6px; padding: 6px 10px; }
.spotlay .say .go { color: #1a1008; background: #ffc860; border-color: #ffe2a0; font-size: 16px; font-weight: bold; padding: 8px 14px; }
.spotlay .cover { position: absolute; inset: 0; pointer-events: auto; }
.spotlay .finger { position: absolute; width: 46px; height: 46px; margin: -23px 0 0 -23px; border-radius: 50%; background: rgba(255,224,160,0.55); border: 2px solid #ffe0a0; box-sizing: border-box; animation: spotdrag 1.5s ease-in-out infinite; }
@keyframes spotdrag { 0% { transform: scale(1.3); opacity: 0; } 20% { transform: scale(1); opacity: 1; } 75% { transform: translateX(var(--go)); opacity: 1; } 100% { transform: translateX(var(--go)); opacity: 0; } }
/* 안내창 (유저: 시인성이 안 좋음 → 뒤는 더 어둡게, 창은 밝은 갈색 + 쇠 테두리, 글자 크게, 할 일 칸이 가장 눈에 띄게) */
#guidepop { z-index: 7; background: rgba(3,2,1,0.8); }
:is(#guidepop, #lordvisit) .gp { margin: auto; width: min(560px, 94%); max-height: 100%; overflow-y: auto; padding: 8px 14px 6px; text-align: center; word-break: keep-all; text-wrap: balance; color: #fff3dc; font-size: 18px; border: 12px solid transparent; border-image: url(${UI}ui_panel.png${V}) 64 / 21px stretch; background: linear-gradient(#46331f, #2a1d12) padding-box; filter: drop-shadow(0 0 22px rgba(255,170,70,0.35)); }
:is(#guidepop, #lordvisit) .gt { font-size: 25px; font-weight: bold; color: #ffdc8c; text-shadow: 0 2px 3px #000; margin-bottom: 6px; }
:is(#guidepop, #lordvisit) .ln { margin: 8px 0; }
:is(#guidepop, #lordvisit) b { color: #ffd060; }
:is(#guidepop, #lordvisit) .up { color: #90f090; }
:is(#guidepop, #lordvisit) .dim { color: #d2c0a0; }
:is(#guidepop, #lordvisit) .small { font-size: 15px; }
:is(#guidepop, #lordvisit) .gifts { display: flex; justify-content: center; align-items: center; flex-wrap: wrap; gap: 6px 18px; }
:is(#guidepop, #lordvisit) .gifts small { font-size: 15px; color: #d2c0a0; }
:is(#guidepop, #lordvisit) .gift { display: flex; align-items: center; gap: 6px; }
:is(#guidepop, #lordvisit) .gift img { width: 32px; height: 32px; object-fit: contain; }
:is(#guidepop, #lordvisit) .gift b { font-size: 22px; color: #90f090; }
:is(#guidepop, #lordvisit) .todo { margin-top: 10px; padding: 8px 12px 11px; font-size: 20px; line-height: 1.4; color: #fff; background: rgba(10,6,3,0.62); border: 1px solid #c8923c; border-radius: 6px; }
:is(#guidepop, #lordvisit) .todo small { display: block; font-size: 14px; color: #ffb050; margin-bottom: 2px; }
:is(#guidepop, #lordvisit) .btns { justify-content: center; margin-top: 10px; }
:is(#guidepop, #lordvisit) .btns button { font-size: 18px; min-width: 130px; min-height: 44px; }
@keyframes coachring { from { box-shadow: 0 0 4px 1px rgba(255,190,60,0.5); opacity: 0.65; } to { box-shadow: 0 0 20px 6px rgba(255,190,60,0.95); opacity: 1; } }
/* 내 직업 스킬 옵션이 붙은 아이템 ★ (왼쪽 위) */
.overlay .cell .mine { position: absolute; left: 3px; top: 1px; color: #ffd060; font-size: 15px; text-shadow: 0 0 3px #000, 0 0 6px #ff9020; }
.overlay .goods { border-bottom-color: #26221e; }
.overlay .statrow, .overlay .kv { border-bottom-color: #23201c; }
/* 스킬 트리: 뼈 테 */
.overlay .node { border-color: #3a342c; background: #0a0908; }
.overlay .node.learned { border-color: var(--bone); }
.overlay .node.can { border-color: var(--ember); box-shadow: 0 0 8px #a0402a; animation: none; }
.overlay .link { background: #2a2622; }
.overlay .link.on { background: var(--bone); box-shadow: none; }
.overlay .node .lv { background: #0e0c0a; border-color: var(--bone); }
.overlay .node .slotno, .overlay .node .pluscorner { background: var(--bone); color: #120c08; }
.overlay .rowlabel.reached { color: var(--bone); }
/* 팝업 */
.overlay .popup-bg { background: rgba(0,0,0,0.65); }
.overlay .popup { box-shadow: 0 8px 40px #000; }
.overlay .popup-btns { border-top-color: #2a2622; }
.overlay .tt-iconwrap, .overlay .forge { border-radius: 0; background: url(${UI}ui_cell.png${V}) center / 100% 100% no-repeat, radial-gradient(#1a1410, #060505); }
.overlay .forge { background: url(${UI}ui_cell.png${V}) center / 100% 100% no-repeat, radial-gradient(#3a140a, #0a0605); }
.overlay ::-webkit-scrollbar-thumb { background: #4a443c; }
.overlay * { scrollbar-color: #4a443c transparent; }
/* 타이틀 화면도 같은 돌 */
#title { background: radial-gradient(#140c0a, #030202); }
#title .slot, #title .cls { border: 9px solid transparent; border-radius: 0; border-image: url(${UI}ui_panel.png${V}) 64 / 21px stretch; background: ${STONE}; background-clip: padding-box; }
#title .cls.on { border-image-source: url(${UI}ui_panel.png${V}); filter: brightness(1.25); }
#title input { border-radius: 0; border-color: #4a443c; background: #0c0b0a; }
/* 폰 가로 화면 (낮은 화면): 테두리·버튼을 얇게 해서 칸을 넓게 */
@media (max-height: 440px) {
  .overlay .top { border-width: 5px; border-image-width: 12px; }
  .overlay button { min-height: 30px; border-width: 6px 14px; border-image-width: 6px 14px; padding: 0 3px; font-size: 14px; }
  .overlay .tab { font-size: 14px; padding: 0 10px; }
  .overlay .bag > .col, .overlay .stats > .col, .overlay .skills > *, .overlay .shop > .col, .overlay .wplist, .overlay .col.single, .overlay .popup { border-width: 7px; border-image-width: 16px; }
  .overlay .body { padding-top: 2px; }
  .overlay .anvil .av-go { padding: 0; min-height: 0; height: 42px; }
  .overlay .anvil .av-gain .kv { padding: 0; line-height: 1.3; }
}
/* 캐릭터 선택: 밤의 야영지 장면(Phaser) 위에 글씨·정보창만 띄움 (유저 결정: 디아블로2처럼 캐릭터들이 모닥불 앞에 서 있음) */
#title.camp { background: transparent; justify-content: flex-start; pointer-events: none; overflow: hidden; }
#title.camp > * { pointer-events: auto; }
#title.camp .logo, #title.camp .sub, #title.camp .grow, #title.camp .hint2 { pointer-events: none; }
#title.camp .hint2 button { pointer-events: auto; }
#title.camp .logo { margin-top: 6px; }
#title.camp .grow { flex: 1; }
#title.camp .pick { position: absolute; transform: translateX(-50%); padding: 5px 6px; display: flex; flex-direction: column; align-items: center; gap: 3px; background: rgba(6, 5, 4, 0.6); border: 1px solid rgba(216, 192, 144, 0.22); border-radius: 4px; }
#title.camp .pick .where { font-size: 12px; white-space: nowrap; text-shadow: 0 1px 2px #000; }
#title.camp .pick .row, #title.camp .pick .diff { display: flex; gap: 4px; }
#title.camp .pick button { white-space: nowrap; min-height: 28px; padding: 0 8px; margin: 0; font-size: 14px; border-width: 7px; border-image-width: 7px; }
#title.camp .pick .diff button { min-height: 22px; padding: 0 6px; font-size: 12px; border-width: 5px; border-image-width: 5px; }
#title.camp .pick .start { min-width: 84px; font-size: 15px; }
#title.camp .pick .del { color: #a09080; font-size: 12px; }
#title.camp .hint2 { position: absolute; right: max(10px, env(safe-area-inset-right)); top: 8px; font-size: 12px; text-shadow: 0 1px 2px #000; }
#title.camp.solid { background: rgba(4, 3, 3, 0.9); pointer-events: auto; justify-content: safe center; overflow-y: auto; }
#title.camp.solid .grow { display: none; }
`;
