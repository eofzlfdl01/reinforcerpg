// 효과음: 소리 파일(data/audio.ts SFX_FILES)이 있으면 그걸 틀고, 없으면 Web Audio로 합성한다.
// 브라우저는 첫 터치 전에는 소리를 막으므로 unlock()을 첫 터치에서 호출한다.

import { AUDIO, FORGE_LOWPASS, SFX_FILES, SFX_FILE_VOLUME, SFX_PITCH, SFX_TONE } from '../data/audio';
import { Settings, onSettingsChange } from '../game/settings';

type SfxName = keyof Omit<typeof AUDIO, 'master'>;

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private lastPlayed = new Map<string, number>();
  private buffers = new Map<string, { buf: AudioBuffer; off: number; dur?: number }[]>();

  /** 소리 파일 불러오기 (첫 터치 때 한 번) */
  private loadFiles(): void {
    const base = import.meta.env.BASE_URL + 'audio/sfx/';
    // 같은 파일은 한 번만 받는다
    const cache = new Map<string, Promise<AudioBuffer>>();
    const load = (file: string) => {
      let p = cache.get(file);
      if (!p) {
        p = fetch(base + file)
          .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(file))))
          .then((ab) => this.ctx!.decodeAudioData(ab));
        cache.set(file, p);
      }
      return p;
    };
    for (const [name, files] of Object.entries(SFX_FILES)) {
      for (const entry of files) {
        const [file, clip] = entry.split('#');
        const [a, b] = clip ? clip.split('-').map(Number) : [0, undefined];
        load(file)
          .then((buf) => {
            const list = this.buffers.get(name) ?? [];
            list.push({ buf, off: a, dur: b !== undefined ? b - a : undefined });
            this.buffers.set(name, list);
          })
          .catch(() => {
            /* 못 불러오면 합성 소리 */
          });
      }
    }
  }

  /** 소리 파일 틀기. 파일이 없으면 false (→ 합성 소리) */
  /**
   * 소리 파일 틀기. 파일이 없으면 false (→ 합성 소리)
   * lowpassHz: 이 소리만 고음을 더 깎는다 (대장간 소리 등)
   */
  private file(name: string, vol: number, rate = 1, lowpassHz = 0): boolean {
    const list = this.buffers.get(name);
    if (!list?.length || !this.ctx || !this.master) return false;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    const pick = list[Math.floor(Math.random() * list.length)];
    src.buffer = pick.buf;
    const pr = rate * (SFX_PITCH[name] ?? SFX_TONE.filePitch) * (0.96 + Math.random() * 0.08);
    src.playbackRate.value = pr;
    const g = ctx.createGain();
    const gain = Math.min(1, vol * SFX_FILE_VOLUME);
    g.gain.value = gain;
    let out: AudioNode = src;
    if (lowpassHz > 0) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lowpassHz;
      f.Q.value = 0.6;
      src.connect(f);
      out = f;
    }
    out.connect(g);
    g.connect(this.master);
    const now = ctx.currentTime;
    src.start(now, pick.off, pick.dur);
    // 긴 파일의 일부만 틀 때 끝을 부드럽게 줄여서 '틱' 하고 끊기지 않게
    if (pick.dur !== undefined) {
      const real = pick.dur / pr;
      const fade = Math.min(0.08, real * 0.3);
      g.gain.setValueAtTime(gain, now + real - fade);
      g.gain.linearRampToValueAtTime(0.0001, now + real);
    }
    return true;
  }

  /** 배경음악이 같은 오디오 장치를 쓴다 */
  get context(): AudioContext | null {
    return this.ctx;
  }

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctor) return;
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = AUDIO.master * Settings.sfx;
      onSettingsChange(() => {
        if (this.master) this.master.gain.value = AUDIO.master * Settings.sfx;
      });
      // 높은 소리를 깎아 전체 톤을 어둡게
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = SFX_TONE.lowpassHz;
      lp.Q.value = 0.5;
      this.master.connect(lp);
      // 여러 소리가 겹쳐 소리가 깨지지(찢어지지) 않게 마지막에 압축기
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -12;
      comp.knee.value = 8;
      comp.ratio.value = 10;
      comp.attack.value = 0.003;
      comp.release.value = 0.2;
      lp.connect(comp);
      comp.connect(this.ctx.destination);
      const len = this.ctx.sampleRate * 0.5;
      this.noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      this.loadFiles();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  /** 같은 소리가 너무 촘촘히 겹치지 않게 */
  private gate(name: string, minGapMs: number): boolean {
    if (!this.ctx || this.ctx.state !== 'running') return false;
    const now = performance.now();
    const last = this.lastPlayed.get(name) ?? 0;
    if (now - last < minGapMs) return false;
    this.lastPlayed.set(name, now);
    return true;
  }

  private env(vol: number, attack: number, decay: number, at: number): GainNode {
    const g = this.ctx!.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), at + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, at + attack + decay);
    g.connect(this.master!);
    return g;
  }

  private tone(type: OscillatorType, f0: number, f1: number, vol: number, attack: number, decay: number, delay = 0) {
    if (!this.ctx) return; // 소리가 아직 안 켜졌으면 조용히 (오류로 대장간이 멈추지 않게)
    const t = this.ctx!.currentTime + delay;
    const o = this.ctx!.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0 * SFX_TONE.synthPitch, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, f1 * SFX_TONE.synthPitch), t + attack + decay);
    o.connect(this.env(vol, attack, decay, t));
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  private noiseBurst(filter: BiquadFilterType, freq: number, q: number, vol: number, attack: number, decay: number, freqEnd?: number) {
    if (!this.ctx) return;
    const t = this.ctx!.currentTime;
    const src = this.ctx!.createBufferSource();
    src.buffer = this.noise;
    const f = this.ctx!.createBiquadFilter();
    f.type = filter;
    f.frequency.setValueAtTime(freq, t);
    if (freqEnd) f.frequency.exponentialRampToValueAtTime(freqEnd, t + attack + decay);
    f.Q.value = q;
    src.connect(f);
    f.connect(this.env(vol, attack, decay, t));
    src.start(t);
    src.stop(t + attack + decay + 0.05);
  }

  private vol(name: SfxName): number {
    return AUDIO[name];
  }

  hit(): void {
    if (!this.gate('hit', 35)) return;
    const v = this.vol('hit');
    if (this.file('hit', v)) return;
    this.noiseBurst('lowpass', 2200, 1, v * 0.7, 0.002, 0.08);
    this.tone('sine', 140, 50, v, 0.002, 0.12);
  }

  heavyHit(): void {
    if (!this.gate('heavy', 60)) return;
    const v = this.vol('heavyHit');
    if (this.file('heavyHit', v)) return;
    this.noiseBurst('lowpass', 1400, 1, v * 0.8, 0.002, 0.25, 200);
    this.tone('sine', 110, 32, v, 0.003, 0.3);
    this.tone('triangle', 70, 40, v * 0.6, 0.003, 0.25);
  }

  swing(): void {
    if (!this.gate('swing', 60)) return;
    if (this.file('swing', this.vol('swing'))) return;
    this.noiseBurst('bandpass', 700, 2, this.vol('swing'), 0.03, 0.1, 2400);
  }

  /** 마법 시전 (원소별 음색) */
  cast(el: string): void {
    if (!this.gate('cast', 70)) return;
    const v = this.vol('swing');
    const fileName = el === 'fire' ? 'castFire' : el === 'cold' ? 'castCold' : el === 'light' || el === 'lightning' ? 'castLight' : el === 'poison' ? 'castPoison' : el === 'dark' ? 'castDark' : '';
    if (fileName && this.file(fileName, v * 0.9)) return;
    if (el === 'fire') this.noiseBurst('lowpass', 900, 1, v * 1.1, 0.02, 0.25, 300);
    else if (el === 'cold') this.tone('sine', 1600, 900, v * 0.5, 0.01, 0.2);
    else {
      this.tone('square', 900, 1800, v * 0.25, 0.005, 0.08);
      this.noiseBurst('highpass', 3000, 1, v * 0.5, 0.005, 0.08);
    }
  }

  whirlTick(): void {
    if (!this.gate('whirl', 100)) return;
    if (this.file('whirl', this.vol('whirl') * 1.2)) return;
    this.noiseBurst('bandpass', 500, 3, this.vol('whirl'), 0.04, 0.14, 1600);
  }

  /** 회전베기 한 바퀴에 맞은 소리: 몇 마리든 한 번, 살에 박히는 낮은 소리를 겹쳐 묵직하게. big = 강타가 났거나 여러 마리 */
  whirlHit(big: boolean): void {
    if (!this.gate('whirlHit', 110)) return;
    big = big && this.gate('whirlBig', 300); // 묵직한 소리는 한 번 걸러 한 번 (계속이면 귀가 피곤)
    const v = this.vol('whirlHit');
    this.file('gore', v * (big ? 0.9 : 0.7), 0.85);
    this.tone('sine', big ? 120 : 105, 40, v * (big ? 0.55 : 0.4), 0.002, 0.13); // 배에 울리는 낮은 퍽
    if (this.file(big ? 'heavyHit' : 'hit', v, big ? 0.85 : 0.95)) return;
    this.noiseBurst('lowpass', big ? 1400 : 2200, 1, v * 0.7, 0.002, big ? 0.2 : 0.1, 300);
    this.tone('sine', big ? 110 : 140, 40, v, 0.002, big ? 0.24 : 0.14);
  }

  /** 기본 공격이 한 번에 여러 마리를 때렸을 때 덧붙는 묵직한 소리 */
  crowdHit(): void {
    if (!this.gate('crowd', 110)) return;
    const v = this.vol('whirlHit');
    this.file('heavyHit', v * 0.7, 0.85);
    this.file('gore', v * 0.6, 0.85);
  }

  gold(): void {
    if (!this.gate('gold', 50)) return;
    const v = this.vol('gold');
    if (this.file('gold', v)) return;
    this.tone('sine', 2100, 2000, v, 0.002, 0.09);
    this.tone('sine', 2800, 2700, v * 0.7, 0.002, 0.12, 0.05);
  }

  /** 강화석 드랍: 맑게 울리는 종소리 */
  stone(): void {
    if (!this.gate('stone', 100)) return;
    const v = this.vol('stone');
    if (this.file('stone', v * 0.7)) return;
    this.tone('sine', 1320, 1318, v, 0.004, 1.4);
    this.tone('sine', 1980, 1976, v * 0.5, 0.004, 1.1, 0.02);
    this.tone('sine', 2640, 2636, v * 0.3, 0.004, 0.9, 0.04);
    this.tone('sine', 3960, 3950, v * 0.15, 0.004, 0.6, 0.15);
  }

  itemDrop(): void {
    if (!this.gate('itemDrop', 60)) return;
    if (this.file('itemDrop', this.vol('itemDrop'))) return;
    this.tone('triangle', 300, 120, this.vol('itemDrop'), 0.002, 0.1);
  }

  pickup(): void {
    if (!this.gate('pickup', 60)) return;
    const v = this.vol('pickup');
    if (this.file('pickup', v)) return;
    this.tone('square', 600, 600, v * 0.3, 0.002, 0.04);
    this.tone('square', 900, 900, v * 0.3, 0.002, 0.06, 0.05);
  }

  playerHurt(): void {
    if (!this.gate('hurt', 120)) return;
    const v = this.vol('playerHurt');
    if (this.file('playerHurt', v)) return;
    this.tone('sawtooth', 220, 90, v * 0.4, 0.005, 0.15);
    this.noiseBurst('lowpass', 900, 1, v * 0.5, 0.002, 0.1);
  }

  levelUp(): void {
    if (!this.gate('levelUp', 300)) return;
    const v = this.vol('levelUp');
    this.file('levelUp', v);
    // 낮은 징 + 한 번에 울리는 단조 화음 (차례로 울리면 띠리링처럼 밝게 들림)
    [220, 262, 330].forEach((f) => this.tone('triangle', f, f, v * 0.45, 0.02, 1.2));
  }

  shout(): void {
    if (!this.gate('shout', 150)) return;
    const v = this.vol('shout');
    if (this.file('shout', v * 0.7)) return;
    this.tone('sawtooth', 130, 70, v * 0.5, 0.03, 0.5);
    this.noiseBurst('bandpass', 400, 1.5, v * 0.6, 0.03, 0.5, 200);
  }

  potion(): void {
    if (!this.gate('potion', 100)) return;
    const v = this.vol('potion');
    if (this.file('potion', v * 1.3)) return;
    this.tone('sine', 300, 600, v, 0.01, 0.12);
    this.tone('sine', 350, 700, v * 0.7, 0.01, 0.12, 0.13);
  }

  denied(): void {
    if (!this.gate('denied', 400)) return;
    if (this.file('denied', this.vol('pickup') * 0.6)) return;
    this.tone('square', 180, 150, this.vol('pickup') * 0.3, 0.005, 0.12);
  }

  portal(): void {
    if (!this.gate('portal', 300)) return;
    const v = this.vol('portal');
    this.file('portal', v);
    this.tone('sawtooth', 70, 140, v * 0.3, 0.2, 0.8);
    this.noiseBurst('lowpass', 400, 1, v * 0.4, 0.2, 0.8, 150);
  }

  bossRoar(): void {
    if (!this.gate('bossRoar', 1000)) return;
    const v = this.vol('bossRoar');
    if (this.file('bossRoar', v, 0.85)) return;
    this.tone('sawtooth', 90, 45, v * 0.6, 0.1, 1.4);
    this.tone('square', 60, 35, v * 0.3, 0.1, 1.2);
    this.noiseBurst('lowpass', 500, 1, v * 0.6, 0.1, 1.2, 120);
  }

  /** 멀리서 들려오는 늑대 울음 */
  howl(): void {
    if (!this.gate('howl', 5000)) return;
    const v = this.vol('howl');
    if (this.file('howl', v * 2.5, 0.9)) return;
    const t = this.ctx!.currentTime;
    const o = this.ctx!.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(380, t);
    o.frequency.linearRampToValueAtTime(620, t + 0.6);
    o.frequency.linearRampToValueAtTime(560, t + 1.6);
    o.frequency.linearRampToValueAtTime(330, t + 2.4);
    const lfo = this.ctx!.createOscillator();
    lfo.frequency.value = 5;
    const lg = this.ctx!.createGain();
    lg.gain.value = 8;
    lfo.connect(lg);
    lg.connect(o.frequency);
    o.connect(this.env(v, 0.4, 2.0, t));
    o.start(t);
    lfo.start(t);
    o.stop(t + 2.6);
    lfo.stop(t + 2.6);
  }

  /** 지역 분위기 소리: 사막·눈 = 바람, 늪 = 거품, 지옥 = 땅울림, 균열 = 멀리서 들리는 신음 */
  ambient(theme: string): void {
    if (!this.gate('ambient', 5000)) return;
    const v = this.vol('howl');
    if ((theme === 'desert' || theme === 'snow') && this.file('windAmb', v * 2.5)) return;
    if (theme === 'swamp' && this.file('bubbleAmb', v * 2.5)) return;
    if (theme === 'hell' && this.file('hellAmb', v * 2.5, 0.6)) return;
    if (theme === 'rift' && this.file('riftAmb', v * 2.5, 0.5, 900)) return;
    if (theme === 'desert' || theme === 'snow') this.noiseBurst('bandpass', 500, 0.7, v * 1.2, 1.2, 2.5, 900);
    else if (theme === 'swamp') for (let i = 0; i < 4; i++) this.tone('sine', 180 + Math.random() * 120, 400, v * 0.8, 0.01, 0.12, i * 0.25);
    else this.tone('sawtooth', 50, 35, v * 1.5, 0.6, 2.2);
  }

  /** 유니크·세트 드랍: 깊게 울리는 종 */
  rareDrop(big: boolean): void {
    if (!this.gate('rareDrop', 200)) return;
    const v = this.vol('stone');
    if (this.file(big ? 'rareBig' : 'rareSmall', v * (big ? 1 : 0.6))) return;
    if (big) {
      this.tone('sine', 196, 194, v, 0.01, 2.2);
      this.tone('sine', 294, 292, v * 0.6, 0.01, 2.0, 0.05);
      this.tone('sine', 392, 390, v * 0.5, 0.01, 1.8, 0.1);
      this.noiseBurst('bandpass', 3000, 6, v * 0.2, 0.3, 1.2);
    } else {
      this.tone('sine', 880, 878, v * 0.5, 0.005, 0.6);
      this.tone('sine', 1320, 1318, v * 0.3, 0.005, 0.5, 0.06);
    }
  }

  /** 살점이 터지는 소리 */
  gore(): void {
    if (!this.gate('gore', 80)) return;
    const v = this.vol('monsterDeath');
    if (this.file('gore', v)) return;
    this.noiseBurst('lowpass', 900, 2, v * 0.7, 0.005, 0.18, 200);
    this.tone('sine', 90, 40, v * 0.5, 0.005, 0.2);
  }

  /** 강화: 망치질 */
  /** 강화 망치질: 실제 모루 녹음 + 낮은 쿵 */
  hammer(): void {
    const v = this.vol('hammer');
    // 모루 녹음(낮게, 고음 깎음) + 묵직한 타격 몸통 + 낮은 쿵
    if (!this.file('hammer', v * 0.6, 1, FORGE_LOWPASS)) this.noiseBurst('lowpass', 900, 1, v * 0.5, 0.002, 0.2, 200);
    this.file('heavyHit', v * 0.45, 0.6, FORGE_LOWPASS);
    this.tone('sine', 110, 45, v * 0.4, 0.002, 0.22);
  }

  /** 강화 성공: 모루가 길게 울림 + 낮은 징 + 한 번에 울리는 낮은 화음 (밝은 띠리링 X) */
  enhanceSuccess(): void {
    const v = this.vol('enhance');
    this.file('anvilRing', v * 0.6, 1, FORGE_LOWPASS);
    this.file('enhanceSuccess', v * 0.5, 1, FORGE_LOWPASS);
    [131, 156, 196].forEach((f) => this.tone('sine', f, f, v * 0.3, 0.02, 1.8));
  }

  /** 강화 실패 (변화 없음): 둔탁한 쇳덩이 소리 + 낮은 탄식 */
  enhanceFail(): void {
    const v = this.vol('enhance');
    this.file('enhanceFail', v * 0.6, 1, FORGE_LOWPASS);
    this.noiseBurst('lowpass', 400, 1, v * 0.4, 0.005, 0.3, 100);
    this.tone('sawtooth', 120, 70, v * 0.2, 0.02, 0.5, 0.05);
  }

  /** 강화 실패 + 단계 하락: 실패 + 무겁게 가라앉는 소리 */
  enhanceDrop(): void {
    const v = this.vol('enhance');
    this.enhanceFail();
    this.file('heavyHit', v * 0.5, 0.55, FORGE_LOWPASS);
    this.tone('sawtooth', 160, 40, v * 0.3, 0.05, 1.1, 0.15);
    this.tone('sine', 90, 30, v * 0.4, 0.05, 1.2, 0.2);
  }

  /** 보호 주문서가 파괴를 막음: 실패 + 어두운 마법 막이 */
  enhanceProtected(): void {
    const v = this.vol('enhance');
    this.enhanceFail();
    window.setTimeout(() => {
      this.file('buff', v * 0.5, 1, FORGE_LOWPASS);
      this.tone('sawtooth', 80, 160, v * 0.2, 0.15, 0.6);
    }, 150);
  }

  /** 숨 멎는 순간의 심장 소리: 낮게 두 번 */
  forgeBeat(): void {
    const v = this.vol('enhance');
    this.tone('sine', 62, 34, v * 0.75, 0.008, 0.2);
    this.tone('sine', 54, 30, v * 0.5, 0.008, 0.24, 0.17);
  }

  /** 금이 가는 소리 (k = 몇 번째, 뒤로 갈수록 크게) */
  forgeCrack(k: number): void {
    const v = this.vol('enhance') * (0.35 + k * 0.2);
    if (!this.file('enhanceDestroy', v * 0.5, 1.5 - k * 0.12, 2600)) this.noiseBurst('bandpass', 1500, 2, v * 0.5, 0.001, 0.07, 500);
    this.noiseBurst('bandpass', 900 - k * 120, 3, v * 0.45, 0.001, 0.05, 300);
  }

  /** 깨지는 순간 (뒤에 다시 붙는 경우: 울림 없이 뚝) */
  forgeBreak(): void {
    const v = this.vol('enhance');
    this.file('enhanceDestroy', v * 0.6, 1, FORGE_LOWPASS);
    this.file('heavyHit', v * 0.5, 0.5, FORGE_LOWPASS);
  }

  /** 조각이 다시 붙음: 쇠가 맞물리는 소리 + 낮은 화음 */
  forgeMend(): void {
    const v = this.vol('enhance');
    this.file('hammer', v * 0.6, 0.8, FORGE_LOWPASS);
    this.file('anvilRing', v * 0.5, 0.9, FORGE_LOWPASS);
    this.file('buff', v * 0.4, 1, FORGE_LOWPASS);
    [98, 147, 196].forEach((f) => this.tone('sine', f, f, v * 0.24, 0.03, 1.3));
  }

  /** 강화 파괴: 낮게 깨지는 소리 + 묵직한 충격 + 길게 깔리는 어두운 울림 */
  enhanceDestroy(): void {
    const v = this.vol('enhance');
    this.file('enhanceDestroy', v * 0.6, 1, FORGE_LOWPASS);
    this.file('heavyHit', v * 0.6, 0.5, FORGE_LOWPASS);
    this.noiseBurst('lowpass', 600, 1, v * 0.5, 0.005, 0.9, 80);
    this.tone('sawtooth', 70, 30, v * 0.4, 0.05, 2.0, 0.1);
    this.tone('sine', 55, 28, v * 0.45, 0.05, 2.2, 0.1);
  }

  /** 방패 막기 */
  block(): void {
    if (!this.gate('block', 80)) return;
    if (!this.file('block', this.vol('hit') * 1.1)) this.hit();
  }

  /** 몹 근접 공격 (보스는 낮고 크게) */
  monsterAttack(boss: boolean): void {
    if (!this.gate('mAttack', boss ? 300 : 160)) return;
    this.file('monsterAttack', this.vol('monsterVoice') * (boss ? 1.6 : 1), boss ? 0.7 : 1);
  }

  /** 몹이 나를 알아챘을 때 으르렁 */
  growl(boss: boolean): void {
    if (!this.gate('growl', boss ? 800 : 500)) return;
    this.file('growl', this.vol('monsterVoice') * (boss ? 1.8 : 0.9), boss ? 0.7 : 1);
  }

  /** 내가 쓰러짐 */
  playerDeath(): void {
    if (!this.gate('pDeath', 1000)) return;
    // 신음은 남기되 녹음의 지지직(고음 잡음)은 깎는다 + 갑옷이 쓰러지는 쇳소리 + 낮은 울림
    if (!this.file('playerDeath', this.vol('playerHurt') * 1.2, 0.95, 1300)) this.playerHurt();
    window.setTimeout(() => {
      this.file('enhanceFail', this.vol('playerHurt') * 0.9, 0.7, 1600);
      this.file('heavyHit', this.vol('playerHurt') * 0.7, 0.5, 900);
    }, 380);
    this.tone('sawtooth', 90, 40, this.vol('playerHurt') * 0.3, 0.2, 1.8, 0.3);
  }

  /** 웨이포인트 활성화 */
  waypoint(): void {
    if (!this.gate('waypoint', 500)) return;
    this.file('waypoint', this.vol('portal') * 1.2);
    this.tone('sawtooth', 60, 120, this.vol('portal') * 0.35, 0.3, 1.0);
  }

  /** 보스 처치: 낮고 긴 단말마 */
  /** 보스 처치: 단말마 + 땅이 울리는 충격 + 웅장한 낮은 화음과 징 (유저 요청: "와 잡았다" 느낌) */
  bossDeath(): void {
    if (!this.gate('bossDeath', 1500)) return;
    const v = this.vol('bossRoar');
    this.file('bossDeath', v, 0.55);
    this.file('heavyHit', v * 0.9, 0.4, 700);
    this.noiseBurst('lowpass', 300, 1, v * 0.6, 0.02, 1.6, 60);
    window.setTimeout(() => {
      // 길게 부풀어 오르는 단조 화음 (한꺼번에) + 징
      for (const [f, k] of [[110, 0.5], [131, 0.4], [165, 0.35], [220, 0.25]] as const) this.tone('sawtooth', f, f, v * k * 0.35, 0.6, 3.2);
      this.tone('sine', 55, 54, v * 0.6, 0.3, 3.5);
      this.file('rareBig', v * 0.9, 0.6);
      this.file('enhanceSuccess', v * 0.6, 0.5, 1800);
    }, 500);
  }

  /** 순간이동: 낮은 휙 + 어두운 마법 */
  teleport(): void {
    if (!this.gate('teleport', 150)) return;
    const v = this.vol('portal');
    this.file('teleport', v * 1.4);
    this.file('portal', v * 0.6);
  }

  /** 준보스·보스 패턴 시작 */
  monsterCast(): void {
    if (!this.gate('mCast', 300)) return;
    if (!this.file('monsterCast', this.vol('monsterVoice') * 1.8)) this.bossRoar();
  }

  /** 버프·오라 켜기: 낮게 부풀어 오르는 소리 */
  buffOn(): void {
    if (!this.gate('buff', 150)) return;
    const v = this.vol('shout');
    this.file('buff', v * 0.8);
    this.tone('sawtooth', 110, 220, v * 0.25, 0.25, 0.5);
  }

  /** 버프·오라 끄기: 낮게 가라앉는 소리 */
  buffOff(): void {
    if (!this.gate('buff', 150)) return;
    const v = this.vol('shout');
    this.tone('sine', 260, 90, v * 0.5, 0.02, 0.4);
  }

  /** 활 쏘기 */
  bow(): void {
    if (!this.gate('bow', 60)) return;
    if (!this.file('bow', this.vol('swing') * 1.4)) this.swing();
  }

  /** 발소리 (지역마다 다름) */
  footstep(kind: string): void {
    if (!this.gate('foot', 150)) return;
    this.file(kind, this.vol('footstep'));
  }

  /** 메뉴 버튼 */
  click(): void {
    if (!this.gate('click', 40)) return;
    if (this.file('click', this.vol('click'))) return;
    this.tone('square', 1200, 1200, this.vol('click') * 0.2, 0.001, 0.02);
  }

  /** 장비 끼기·벗기 */
  equip(): void {
    if (!this.gate('equip', 80)) return;
    if (!this.file('equip', this.vol('equip'))) this.pickup();
  }

  menuOpen(): void {
    if (this.gate('menuOpen', 200)) this.file('menuOpen', this.vol('menu'));
  }

  menuClose(): void {
    if (this.gate('menuClose', 200)) this.file('menuClose', this.vol('menu'));
  }

  /** 주문서 펼치기 */
  scroll(): void {
    if (this.gate('scroll', 200)) this.file('scroll', this.vol('menu'));
  }

  /** 스킬 배우기 */
  learn(): void {
    if (!this.gate('learn', 100)) return;
    // 낮은 징 + 짧은 화음 (낮게 틀면 작게 들려서 크게)
    const v = this.vol('levelUp');
    this.file('learn', v * 3);
    [196, 247, 294].forEach((f) => this.tone('triangle', f, f, v * 0.7, 0.01, 0.7));
  }

  monsterDeath(): void {

    if (!this.gate('death', 70)) return;
    const v = this.vol('monsterDeath');
    if (this.gate('deathVoice', 140) && this.file('monsterDeath', v * 0.8)) return;
    this.tone('sawtooth', 190, 55, v * 0.35, 0.01, 0.35);
    this.noiseBurst('lowpass', 600, 1, v * 0.4, 0.01, 0.3, 150);
  }
}

export const sfx = new Sfx();
