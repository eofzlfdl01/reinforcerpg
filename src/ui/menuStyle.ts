// 메뉴 화면 스타일 (다크 판타지: 낡은 금속, 가죽, 피)

export const MENU_CSS = `
#menu {
  position: fixed; inset: 0; z-index: 5;
  display: flex; flex-direction: column;
  background: rgba(8, 5, 5, 0.94);
  color: #d8c8a8; font-family: serif; font-size: 13px;
  padding: env(safe-area-inset-top) max(12px, env(safe-area-inset-right)) env(safe-area-inset-bottom) max(12px, env(safe-area-inset-left));
  box-sizing: border-box; touch-action: manipulation; user-select: none; -webkit-user-select: none;
}
#menu button {
  font-family: serif; font-size: 13px; color: #e8dcc0;
  background: linear-gradient(#3a2a20, #1e1410); border: 1px solid #6a5034; border-radius: 4px;
  padding: 6px 10px; margin: 2px; cursor: pointer;
}
#menu button:active { background: #5a3a20; }
#menu button:disabled { color: #8a6a5a; border-color: #3a2a20; background: #1a1210; }
#menu button.main { border-color: #c09050; color: #ffe0a0; }
#menu .top { display: flex; align-items: center; gap: 4px; padding: 6px 0; border-bottom: 1px solid #4a3424; }
#menu .tab { font-size: 15px; padding: 6px 14px; position: relative; }
#menu .tab.on { border-color: #d0a060; color: #ffe0a0; background: linear-gradient(#5a3a22, #2a1a10); }
#menu .dot { position: absolute; top: 3px; right: 3px; width: 7px; height: 7px; border-radius: 50%; background: #e03030; }
#menu .gold { margin-left: auto; color: #c8a860; font-size: 13px; }
#menu .close { margin-left: 10px; }
#menu .body { flex: 1; min-height: 0; overflow: hidden; padding-top: 6px; }
#menu .h { color: #c9a46a; font-size: 14px; margin: 2px 0 4px; letter-spacing: 1px; }
#menu .h2 { color: #b89868; margin: 8px 0 3px; }
#menu .dim { color: #8a7a64; }
#menu .small { font-size: 11px; }
#menu .bad { color: #ff5a4a; }
#menu .up { color: #6fdc6f; }
#menu .down { color: #ff6a5a; }
#menu .hint { color: #8a7a64; padding: 10px; }
#menu .col { min-width: 0; }
#menu .detail { overflow-y: auto; height: 100%; padding-right: 4px; }

#menu .bag { display: grid; grid-template-columns: auto auto 1fr; gap: 12px; height: 100%; }
#menu .eqgrid { display: grid; grid-template-columns: repeat(2, var(--cell)); gap: 3px; }
#menu .invgrid { display: grid; grid-template-columns: repeat(8, var(--cell)); gap: 3px; }
#menu { --cell: min(52px, 11.5vh); }
#menu .cell {
  width: var(--cell); height: var(--cell); margin: 0; padding: 2px;
  background: #140e0c; border: 1px solid #3a2a20; border-radius: 3px;
  display: flex; flex-direction: column; align-items: center; justify-content: center; overflow: hidden;
}
#menu .cell.sel { outline: 2px solid #e0b060; }
#menu .cell.empty .slotname { color: #4a3a2a; }
#menu .slotname { font-size: 9px; color: #7a6a54; line-height: 1; }
#menu .iname { font-size: 10px; line-height: 1.1; text-align: center; word-break: keep-all; overflow: hidden; max-height: 2.3em; }

#menu .tt { background: #120c0a; border: 1px solid #4a3424; border-radius: 4px; padding: 8px; margin-bottom: 6px; line-height: 1.45; }
#menu .tt-title { color: #8a7a64; font-size: 11px; }
#menu .tt-name { font-size: 15px; color: #f0e0c0; }
#menu .tt-sub { color: #9a8a70; font-size: 11px; margin-bottom: 3px; }
#menu .aff { color: #8fb0ff; }
#menu .tier { color: #e0b060; font-size: 11px; }
#menu .diff { margin-bottom: 6px; line-height: 1.4; }
#menu .btns { display: flex; flex-wrap: wrap; margin: 4px 0; }
#menu .milestone { color: #e0b060; margin-top: 4px; }

#menu .stats { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; height: 100%; overflow-y: auto; }
#menu .statrow { display: flex; justify-content: space-between; align-items: center; padding: 6px 0; border-bottom: 1px solid #2a1e16; }
#menu .plus { min-width: 40px; }
#menu .kv { display: flex; justify-content: space-between; padding: 2px 0; border-bottom: 1px dotted #2a1e16; }

#menu .skills { display: grid; grid-template-columns: 1.6fr 1fr; gap: 12px; height: 100%; }
#menu .trees { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; overflow-y: auto; align-content: start; }
#menu .trees .full { grid-column: 1 / -1; margin-top: 0; }
#menu .tree { display: flex; flex-direction: column; gap: 5px; }
#menu .skill { position: relative; background: #140e0c; border: 1px solid #4a3424; border-radius: 4px; padding: 6px 8px; min-height: 40px; }
#menu .skill.sel { border-color: #e0b060; }
#menu .skill.locked { opacity: 0.45; }
#menu .skill .plus { position: absolute; right: 2px; top: 50%; transform: translateY(-50%); min-width: 32px; padding: 4px; color: #ffe0a0; border-color: #c09050; }
#menu .badge { font-size: 10px; color: #1a0a00; background: #c09050; border-radius: 3px; padding: 0 3px; }

#menu .settings { overflow-y: auto; height: 100%; }
`;
