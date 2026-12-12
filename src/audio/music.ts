// 배경음악: 소리 파일 없이 Web Audio로 만드는 어둡고 우울한 분위기 음악.
// 낮게 깔리는 웅웅거림(드론) + 가끔 울리는 단조 화음 + 마을은 쓸쓸한 현 뜯는 소리, 지옥·균열은 심장 박동.
// 음악 파일(data/audio.ts MUSIC_FILES)이 있으면 파일을 틀고, 못 불러오면 이 합성 음악으로 대신한다.

import { AUDIO, MUSIC_FILES, MUSIC_FILE_VOLUME } from '../data/audio';
import type { ThemeId } from '../data/themes';
import { sfx } from './sfx';
import { Settings, onSettingsChange } from '../game/settings';

const ROOT: Record<ThemeId, number> = {
  forest: 73.42, // D2
  swamp: 69.3, // C#2
  desert: 82.41, // E2
  snow: 87.31, // F2
  hell: 55.0, // A1
  rift: 58.27, // A#1
};

/** 단조·프리지안 음계 (반음 수) */
const SCALE = [0, 1, 3, 5, 7, 8, 10, 12];

interface Playing {
  key: string;
  gain: GainNode;
  nodes: AudioScheduledSourceNode[];
  timers: number[];
}

/** 파일 음악: 서서히 커지고 작아진다 */
class FileTrack {
  readonly el: HTMLAudioElement;
  private target = 0;
  private timer = 0;
  failed = false;

  constructor(readonly key: string, url: string, onFail: () => void) {
    this.el = new Audio(url);
    this.el.loop = true;
    this.el.preload = 'auto';
    this.el.volume = 0;
    this.el.addEventListener('error', () => {
      this.failed = true;
      onFail();
    });
  }

  fadeTo(vol: number, sec: number, then?: () => void): void {
    this.target = Math.max(0, Math.min(1, vol));
    window.clearInterval(this.timer);
    const step = Math.max(0.01, Math.abs(this.target - this.el.volume) / Math.max(1, sec * 20));
    this.timer = window.setInterval(() => {
      const v = this.el.volume;
      const nv = v < this.target ? Math.min(this.target, v + step) : Math.max(this.target, v - step);
      this.el.volume = nv;
      if (nv === this.target) {
        window.clearInterval(this.timer);
        then?.();
      }
    }, 50);
  }

  start(vol: number): void {
    void this.el.play().catch(() => {
      /* 아직 터치 전 */
    });
    this.fadeTo(vol, 2.5);
  }

  stop(): void {
    this.fadeTo(0, 1.5, () => this.el.pause());
  }
}

class Music {
  private cur: Playing | null = null;
  private file: FileTrack | null = null;
  private enabled = true;
  /** 지금 지역 (보스전이 끝나면 돌아갈 곡) */
  private area: { theme: ThemeId; town: boolean } | null = null;
  private boss = false;
  private failedKeys = new Set<string>();

  private fileVol(town: boolean): number {
    return MUSIC_FILE_VOLUME * Settings.music * (town ? 0.8 : 1);
  }

  /** 파일 음악 틀기. 파일이 없거나 실패한 적 있으면 false */
  private playFile(key: string, town: boolean): boolean {
    const name = MUSIC_FILES[key];
    if (!name || this.failedKeys.has(key)) return false;
    if (this.file?.key === key && !this.file.failed) {
      // 터치 전이라 못 틀었으면 다시
      if (this.file.el.paused) this.file.start(this.fileVol(town));
      return true;
    }
    this.stop();
    const track = new FileTrack(key, import.meta.env.BASE_URL + 'audio/music/' + name, () => {
      this.failedKeys.add(key);
      if (this.file === track) {
        this.file = null;
        if (this.area) this.play(this.area.theme, this.area.town);
      }
    });
    this.file = track;
    track.start(this.fileVol(town));
    return true;
  }

  /** 보스전 음악 켜기·끄기 (보스가 살아 있는 동안) */
  setBoss(on: boolean): void {
    if (on === this.boss || !this.area) return;
    this.boss = on;
    if (!this.enabled || Settings.music <= 0) return;
    if (on) {
      const key = this.area.theme === 'hell' || this.area.theme === 'rift' ? 'boss2' : 'boss';
      this.playFile(key, false);
    } else this.play(this.area.theme, this.area.town);
  }

  constructor() {
    onSettingsChange(() => {
      if (this.file && Settings.music > 0) this.file.fadeTo(this.fileVol(!!this.area?.town), 0.2);
      if (this.cur && Settings.music > 0) this.cur.gain.gain.value = AUDIO.music * Settings.music;
      if (Settings.music <= 0) this.stop();
    });
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (!on) this.stop();
  }

  stop(): void {
    if (this.file) {
      this.file.stop();
      this.file = null;
    }
    const p = this.cur;
    if (!p) return;
    this.cur = null;
    const ctx = sfx.context;
    for (const t of p.timers) window.clearInterval(t);
    if (!ctx) return;
    const now = ctx.currentTime;
    p.gain.gain.cancelScheduledValues(now);
    p.gain.gain.setValueAtTime(p.gain.gain.value, now);
    p.gain.gain.linearRampToValueAtTime(0, now + 1.5);
    window.setTimeout(() => p.nodes.forEach((n) => { try { n.stop(); } catch { /* 이미 멈춤 */ } }), 1700);
  }

  play(theme: ThemeId, town: boolean): void {
    this.area = { theme, town };
    this.boss = false;
    if (!this.enabled || Settings.music <= 0) return;
    if (this.playFile(town ? 'town' : theme, town)) return;
    this.playSynth(theme, town);
  }

  private playSynth(theme: ThemeId, town: boolean): void {
    const key = `${theme}:${town}`;
    if (this.cur?.key === key) return;
    const ctx = sfx.context;
    if (!ctx || ctx.state !== 'running') return;
    this.stop();
    const root = ROOT[theme];
    const out = ctx.createGain();
    out.gain.value = 0;
    out.connect(ctx.destination);
    out.gain.linearRampToValueAtTime(AUDIO.music * Settings.music * (town ? 0.8 : 1), ctx.currentTime + 3);
    const p: Playing = { key, gain: out, nodes: [], timers: [] };

    // 1) 드론: 근음 + 5도, 살짝 어긋나게 → 웅웅거림. 느리게 열리고 닫히는 필터
    const filt = ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = town ? 260 : 340;
    filt.Q.value = 4;
    filt.connect(out);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 120;
    lfo.connect(lfoGain);
    lfoGain.connect(filt.frequency);
    lfo.start();
    p.nodes.push(lfo);
    for (const [mul, det, vol] of [[1, -6, 0.32], [1.5, 5, 0.18], [0.5, 0, 0.35], [2, 9, 0.06]] as const) {
      const o = ctx.createOscillator();
      o.type = mul === 0.5 ? 'sine' : 'sawtooth';
      o.frequency.value = root * mul;
      o.detune.value = det;
      const g = ctx.createGain();
      g.gain.value = vol;
      o.connect(g);
      g.connect(filt);
      o.start();
      p.nodes.push(o);
    }

    // 2) 바람 소리 (걸러진 잡음)
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    noise.loop = true;
    const nf = ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = theme === 'snow' || theme === 'desert' ? 700 : 400;
    nf.Q.value = 0.6;
    const ng = ctx.createGain();
    ng.gain.value = theme === 'snow' || theme === 'desert' ? 0.16 : 0.07;
    noise.connect(nf);
    nf.connect(ng);
    ng.connect(out);
    noise.start();
    p.nodes.push(noise);

    // 3) 가끔 울리는 단조 화음 (느리게 나타났다 사라짐)
    const pad = () => {
      if (!this.cur || this.cur !== p) return;
      const t = ctx.currentTime;
      const deg = [0, 2, 4, 5][Math.floor(Math.random() * 4)];
      for (const step of [0, 2, 4]) {
        const semis = SCALE[(deg + step) % SCALE.length] + (deg + step >= SCALE.length ? 12 : 0);
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = root * 4 * Math.pow(2, semis / 12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.05, t + 2.5);
        g.gain.linearRampToValueAtTime(0, t + 7);
        o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(t + 7.2);
      }
    };
    p.timers.push(window.setInterval(pad, town ? 7000 : 9000));

    // 4) 마을: 쓸쓸한 현 뜯는 소리 / 지옥·균열: 심장 박동
    if (town) {
      let i = 0;
      const pattern = [0, 3, 4, 3, 5, 4, 3, 1];
      p.timers.push(window.setInterval(() => {
        if (!this.cur || this.cur !== p) return;
        const t = ctx.currentTime;
        const semis = SCALE[pattern[i++ % pattern.length]];
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = root * 8 * Math.pow(2, semis / 12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.07, t);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
        o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(t + 1.7);
      }, 900));
    } else if (theme === 'hell' || theme === 'rift') {
      p.timers.push(window.setInterval(() => {
        if (!this.cur || this.cur !== p) return;
        for (const dt of [0, 0.22]) {
          const t = ctx.currentTime + dt;
          const o = ctx.createOscillator();
          o.type = 'sine';
          o.frequency.setValueAtTime(70, t);
          o.frequency.exponentialRampToValueAtTime(35, t + 0.25);
          const g = ctx.createGain();
          g.gain.setValueAtTime(0.25, t);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
          o.connect(g);
          g.connect(out);
          o.start(t);
          o.stop(t + 0.35);
        }
      }, 1500));
    }
    this.cur = p;
  }
}

export const music = new Music();
