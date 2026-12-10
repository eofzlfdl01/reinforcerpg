// 메뉴·상점·타이틀 화면 스타일 (다크 판타지: 낡은 금속, 가죽, 피)

export const MENU_CSS = `
.overlay {
  position: fixed; inset: 0; z-index: 5;
  display: flex; flex-direction: column;
  background: rgba(8, 5, 5, 0.95);
  color: #d8c8a8; font-family: serif; font-size: 13px;
  padding: env(safe-area-inset-top) max(12px, env(safe-area-inset-right)) env(safe-area-inset-bottom) max(12px, env(safe-area-inset-left));
  box-sizing: border-box; touch-action: manipulation; user-select: none; -webkit-user-select: none;
  --cell: min(46px, 10.2vh);
  --node: min(54px, 11vh);
  --rowh: calc(var(--node) + min(16px, 3.2vh));
}
.overlay button {
  font-family: serif; font-size: 13px; color: #e8dcc0;
  background: linear-gradient(#3a2a20, #1e1410); border: 1px solid #6a5034; border-radius: 4px;
  padding: 6px 10px; margin: 2px; cursor: pointer;
}
.overlay button:active { background: #5a3a20; }
.overlay button:disabled { color: #7a6a5a; border-color: #3a2a20; background: #1a1210; }
.overlay button.main { border-color: #c09050; color: #ffe0a0; }
.overlay button.big { font-size: 16px; padding: 10px 24px; }
.overlay .top { display: flex; align-items: center; gap: 4px; padding: 6px 0; border-bottom: 1px solid #4a3424; }
.overlay .title { font-size: 17px; color: #e0c088; letter-spacing: 1px; }
.overlay .tab { font-size: 15px; padding: 6px 14px; position: relative; }
.overlay .tab.on { border-color: #d0a060; color: #ffe0a0; background: linear-gradient(#5a3a22, #2a1a10); }
.overlay .dot { position: absolute; top: 3px; right: 3px; width: 7px; height: 7px; border-radius: 50%; background: #e03030; }
.overlay .gold { margin-left: auto; color: #c8a860; font-size: 13px; display: flex; align-items: center; gap: 3px; }
.overlay .gold img, .overlay img.inl { width: 18px; height: 18px; vertical-align: middle; }
.overlay .close { margin-left: 10px; }
.overlay .body { flex: 1; min-height: 0; overflow: hidden; padding-top: 6px; }
.overlay .h { color: #c9a46a; font-size: 14px; margin: 2px 0 4px; letter-spacing: 1px; }
.overlay .h2 { color: #b89868; margin: 8px 0 3px; }
.overlay .dim { color: #8a7a64; }
.overlay .small { font-size: 11px; }
.overlay .bad { color: #ff5a4a; }
.overlay .up { color: #6fdc6f; }
.overlay .down { color: #ff6a5a; }
.overlay .hint { color: #8a7a64; padding: 10px; line-height: 1.5; }
.overlay .col { min-width: 0; overflow-y: auto; }
.overlay .detail { overflow-y: auto; height: 100%; padding-right: 4px; }

/* 아이템 칸 (아이콘만) */
.overlay .cell {
  position: relative; width: var(--cell); height: var(--cell); margin: 0; padding: 0;
  background: radial-gradient(#22180f, #0e0a08); border: 1px solid #3a2a20; border-radius: 4px;
  display: flex; align-items: center; justify-content: center; overflow: hidden;
}
.overlay .cell.g-rare { background: radial-gradient(#3a3010, #0e0a08); }
.overlay .cell.g-unique { background: radial-gradient(#3a2610, #0e0a08); }
.overlay .cell.sel { outline: 2px solid #ffe0a0; }
.overlay .cell .icon { width: 86%; height: 86%; image-rendering: auto; pointer-events: none; }
.overlay .cell .enh { position: absolute; right: 2px; top: 1px; font-size: 10px; color: #fff; text-shadow: 0 0 3px #000, 0 0 3px #000; }
.overlay .slotname { font-size: 9px; color: #4a3a2a; line-height: 1; }
.overlay .eqgrid { display: grid; grid-template-columns: repeat(3, var(--cell)); grid-auto-rows: var(--cell); gap: 4px; }
.overlay .invgrid { display: grid; grid-template-columns: repeat(8, var(--cell)); gap: 3px; }
.overlay .shopgrid { display: grid; grid-template-columns: repeat(4, var(--cell)); gap: 3px; }
.overlay .stashgrid { display: grid; grid-template-columns: repeat(10, calc(var(--cell) * 0.82)); gap: 2px; }
.overlay .stashgrid .cell { width: calc(var(--cell) * 0.82); height: calc(var(--cell) * 0.82); }
.overlay .eqrow { display: grid; grid-template-columns: repeat(10, calc(var(--cell) * 0.82)); gap: 2px; margin-bottom: 6px; }
.overlay .eqrow .cell { width: calc(var(--cell) * 0.82); height: calc(var(--cell) * 0.82); }
.overlay .mats { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.overlay .mats span { display: flex; align-items: center; gap: 2px; }
.overlay .mats img { width: 24px; height: 24px; }

/* 강화 빛 효과: 무기 = 실루엣 발광 */
.overlay .glow4 { filter: drop-shadow(0 0 2px #dde8ff) drop-shadow(0 0 4px #9ab8ff); }
.overlay .glow6 { filter: drop-shadow(0 0 3px #5aa0ff) drop-shadow(0 0 7px #3070ff); }
.overlay .glow8 { animation: pulse8 1.2s ease-in-out infinite; }
.overlay .glow9 { animation: pulse9 1s ease-in-out infinite; }
@keyframes pulse8 { 0%,100% { filter: drop-shadow(0 0 3px #b050ff) drop-shadow(0 0 6px #8030ff); } 50% { filter: drop-shadow(0 0 6px #d080ff) drop-shadow(0 0 12px #a040ff); } }
@keyframes pulse9 { 0%,100% { filter: drop-shadow(0 0 3px #ff3050) drop-shadow(0 0 7px #ff1030); } 50% { filter: drop-shadow(0 0 7px #ff6070) drop-shadow(0 0 14px #ff2040); } }
/* 방어구 = 몇 초마다 빛이 스쳐 지나감 */
.overlay .cell:has(.shine4)::after, .overlay .cell:has(.shine6)::after, .overlay .cell:has(.shine8)::after, .overlay .cell:has(.shine9)::after,
.overlay .forge:has(.shine4)::after, .overlay .forge:has(.shine6)::after, .overlay .forge:has(.shine8)::after, .overlay .forge:has(.shine9)::after {
  content: ''; position: absolute; inset: 0; pointer-events: none;
  background: linear-gradient(115deg, transparent 35%, rgba(255,255,255,0.55) 50%, transparent 65%);
  background-size: 300% 100%; background-position: 150% 0;
  animation: shine 5s linear infinite;
}
.overlay .cell:has(.shine6)::after, .overlay .forge:has(.shine6)::after { animation-duration: 3.2s; background-image: linear-gradient(115deg, transparent 35%, rgba(160,200,255,0.7) 50%, transparent 65%); }
.overlay .cell:has(.shine8)::after, .overlay .forge:has(.shine8)::after { animation-duration: 1.8s; background-image: linear-gradient(115deg, transparent 35%, rgba(220,150,255,0.8) 50%, transparent 65%); }
.overlay .cell:has(.shine9)::after, .overlay .forge:has(.shine9)::after { animation-duration: 1.5s; background-image: linear-gradient(115deg, transparent 35%, rgba(255,120,140,0.85) 50%, transparent 65%); }
@keyframes shine { 0% { background-position: 150% 0; } 25%, 100% { background-position: -50% 0; } }

/* 툴팁 */
.overlay .tt { background: #120c0a; border: 1px solid #4a3424; border-radius: 4px; padding: 8px; margin-bottom: 6px; line-height: 1.45; }
.overlay .tt-title { color: #8a7a64; font-size: 11px; }
.overlay .tt-head { display: flex; gap: 8px; align-items: center; margin-bottom: 4px; }
.overlay .tt-icon { width: 44px; height: 44px; flex: none; background: #0a0606; border-radius: 4px; }
.overlay .tt-name { font-size: 15px; color: #f0e0c0; }
.overlay .enhtxt { color: #fff; }
.overlay .tt-sub { color: #9a8a70; font-size: 11px; }
.overlay .aff { color: #8fb0ff; }
.overlay .tier { color: #e0b060; font-size: 11px; }
.overlay .setname { color: #3fd16a; margin-top: 4px; }
.overlay .set-on { color: #6ff08a; }
.overlay .cell.g-set { background: radial-gradient(#103a18, #0e0a08); }
#title .diff { display: flex; gap: 4px; }
#title .diff button.on { border-color: #ff8060; color: #ffb090; }
.overlay .diff { margin-bottom: 6px; line-height: 1.4; }
.overlay .btns { display: flex; flex-wrap: wrap; margin: 4px 0; align-items: center; }
.overlay .milestone { color: #e0b060; margin-top: 4px; }
.overlay .result { margin: 8px 0; padding: 8px; border: 1px solid #4a3424; border-radius: 4px; background: #160e0a; font-size: 14px; }

/* 가방 */
.overlay .bag { display: grid; grid-template-columns: auto auto 1fr; gap: 12px; height: 100%; }

/* 능력치 */
.overlay .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; height: 100%; overflow-y: auto; }
.overlay .statrow { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px solid #2a1e16; }
.overlay .plus { min-width: 40px; }
.overlay .kv { display: flex; justify-content: space-between; padding: 2px 0; border-bottom: 1px dotted #2a1e16; gap: 8px; }

/* 스킬 테크트리 */
.overlay .skills { display: grid; grid-template-columns: auto 1fr; gap: 14px; height: 100%; }
.overlay .techtree { overflow-y: auto; }
.overlay .trees { display: flex; gap: 10px; }
.overlay .tree { display: flex; flex-direction: column; align-items: center; min-width: calc(var(--node) + 24px); }
.overlay .treegrid { position: relative; display: grid; grid-template-rows: repeat(6, var(--node)); row-gap: min(16px, 3.2vh); justify-items: center; }
.overlay .rowlabels .treegrid { justify-items: end; }
.overlay .rowlabel { align-self: center; color: #5a4a3a; font-size: 11px; }
.overlay .rowlabel.reached { color: #b89868; }
.overlay .node {
  position: relative; width: var(--node); height: var(--node); margin: 0; padding: 0; border-radius: 50%;
  border: 2px solid #4a3424; background: #0e0a08; overflow: visible; z-index: 1;
}
.overlay .node img { width: 100%; height: 100%; border-radius: 50%; display: block; filter: grayscale(0.85) brightness(0.55); }
.overlay .node.learned img, .overlay .node.can img { filter: none; }
.overlay .node.learned { border-color: #c09050; }
.overlay .node.can { border-color: #ffd070; box-shadow: 0 0 8px #ffb040; animation: canpulse 1.4s ease-in-out infinite; }
@keyframes canpulse { 50% { box-shadow: 0 0 14px #ffc860; } }
.overlay .node.locked { opacity: 0.55; }
.overlay .node.sel { outline: 2px solid #fff; outline-offset: 2px; }
.overlay .node .lv { position: absolute; right: -4px; bottom: -4px; min-width: 18px; padding: 0 3px; border-radius: 9px; background: #1a0e08; border: 1px solid #c09050; color: #ffe0a0; font-size: 11px; line-height: 16px; }
.overlay .node .lv:empty { display: none; }
.overlay .node .slotno { position: absolute; left: -4px; top: -4px; width: 16px; height: 16px; border-radius: 50%; background: #c09050; color: #1a0a00; font-size: 10px; line-height: 16px; }
.overlay .node .pluscorner { position: absolute; right: -6px; top: -6px; width: 18px; height: 18px; border-radius: 50%; background: #e0a040; color: #1a0a00; font-weight: bold; line-height: 18px; }
.overlay .link { position: absolute; left: 50%; width: 4px; margin-left: -2px; background: #3a2a20; z-index: 0; }
.overlay .link.on { background: linear-gradient(#c09050, #806040); box-shadow: 0 0 4px #c09050; }
.overlay .slotbtn img { width: 20px; height: 20px; vertical-align: middle; margin-left: 4px; border-radius: 50%; }

/* 상점 */
.overlay .shop { display: grid; grid-template-columns: auto auto 1fr; gap: 12px; height: 100%; }
.overlay .goods { display: flex; align-items: center; gap: 6px; padding: 4px 0; border-bottom: 1px solid #2a1e16; }
.overlay .goods img { width: 36px; height: 36px; }
.overlay .goods > div { flex: 1; }
.overlay .chk { display: block; margin: 6px 0; }
.overlay .affixlist { display: flex; flex-direction: column; }
.overlay .affix { text-align: left; }
.overlay .wplist { max-width: 420px; margin: 0 auto; display: flex; flex-direction: column; }
.overlay .wp { font-size: 16px; padding: 12px; text-align: left; }

/* 대장간 연출 */
.overlay .forge { position: relative; width: 96px; height: 96px; margin: 4px auto; border-radius: 8px; background: radial-gradient(#3a1a0a, #0e0806); overflow: hidden; }
.overlay .bigicon { width: 100%; height: 100%; }
.overlay .bigenh { position: absolute; right: 4px; bottom: 2px; font-size: 20px; color: #fff; text-shadow: 0 0 4px #000; }
.overlay .forge.hit { animation: hit 0.3s ease-out; }
@keyframes hit { 0% { transform: translateY(0) scale(1); background: radial-gradient(#ff9040, #3a1a0a); } 30% { transform: translateY(4px) scale(0.96); } 100% { transform: none; } }
.overlay .forge.tense { animation: tense 0.7s linear; }
@keyframes tense { 0%,100% { transform: none; } 50% { transform: scale(1.04); filter: brightness(0.6); } }
.overlay .forge.success { animation: success 0.9s ease-out; }
@keyframes success { 0% { box-shadow: 0 0 0 #fff; background: radial-gradient(#fff8d0, #c08020); } 100% { box-shadow: 0 0 40px #ffd060; } }
.overlay .forge.fail { animation: fail 0.6s; filter: grayscale(0.6); }
@keyframes fail { 20%, 60% { transform: translateX(-4px); } 40%, 80% { transform: translateX(4px); } }
.overlay .forge.destroy { animation: destroy 0.9s forwards; }
@keyframes destroy { 0% { filter: brightness(2); } 100% { transform: scale(1.4) rotate(8deg); opacity: 0; filter: blur(4px) brightness(0.3) sepia(1) hue-rotate(-30deg); } }

/* 타이틀 (캐릭터 선택) */
#title { align-items: center; justify-content: center; background: radial-gradient(#1a0c08, #030202); }
#title .logo { font-size: 44px; color: #c9b48a; text-shadow: 0 0 12px #8a2010, 0 2px 0 #000; letter-spacing: 6px; margin-bottom: 4px; }
#title .sub { color: #6a5a44; margin-bottom: 18px; }
#title .slots { display: flex; gap: 14px; flex-wrap: wrap; justify-content: center; }
#title .slot { width: 190px; min-height: 150px; padding: 12px; border: 1px solid #4a3424; border-radius: 6px; background: linear-gradient(#1a120e, #0c0806); display: flex; flex-direction: column; gap: 6px; }
#title .slot.empty { align-items: center; justify-content: center; color: #6a5a44; }
#title .slot .nm { font-size: 18px; color: #f0dca8; }
#title input { font-family: serif; font-size: 16px; padding: 8px; background: #0e0a08; color: #f0dca8; border: 1px solid #6a5034; border-radius: 4px; width: 220px; }
#title .classes { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin: 10px 0; }
#title .cls { width: 120px; padding: 10px; }
#title .cls.on { border-color: #ffd070; color: #ffe0a0; }
#title .cls small { display: block; color: #8a7a64; font-size: 11px; }
`;
