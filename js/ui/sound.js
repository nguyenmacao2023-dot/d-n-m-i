// Tiếng của mèo Sen: tự tổng hợp bằng Web Audio, không tải tệp nào. Chỉ kêu khi người dùng chạm vào; tắt được và nhớ lựa chọn.
import { readStore, writeStore } from '../core/storage.js';

export const muted = () => readStore('senMute', false) === true;
export const setMuted = (on) => writeStore('senMute', on);

/* Một nốt: tần số đi qua các mốc `freq` trong `dur` giây, âm lượng lên nhanh rồi tắt dần. */
function tone(ctx, out, at, { type = 'sine', freq, dur, gain = 0.3, filter }) {
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq[0], at);
  freq.slice(1).forEach((f, i) => osc.frequency.exponentialRampToValueAtTime(f, at + (dur * (i + 1)) / (freq.length - 1)));
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + Math.min(0.03, dur / 4));
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  let node = osc;
  if (filter) {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 2.5;
    f.frequency.setValueAtTime(filter[0], at);
    f.frequency.linearRampToValueAtTime(filter[1], at + dur);
    node = osc.connect(f);
  }
  node.connect(amp).connect(out);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

export const SOUNDS = {
  // "meo": giọng răng cưa qua bộ lọc mở ra rồi khép lại như miệng mèo; `pitch` đổi cao thấp (đàn mèo).
  meow(ctx, out, at, pitch = 1) {
    tone(ctx, out, at, { type: 'sawtooth', freq: [520 * pitch, 800 * pitch, 720 * pitch, 470 * pitch], dur: 0.55, gain: 0.5, filter: [900 * pitch, 1800 * pitch] });
    tone(ctx, out, at, { freq: [520 * pitch, 800 * pitch, 720 * pitch, 470 * pitch], dur: 0.55, gain: 0.12 });
  },
  purr(ctx, out, at) { for (let i = 0; i < 26; i++) tone(ctx, out, at + i * 0.045, { type: 'sawtooth', freq: [95, 70], dur: 0.04, gain: i % 13 < 8 ? 0.35 : 0.2 }); },
  chomp(ctx, out, at) { [0, 0.16, 0.32].forEach((d) => tone(ctx, out, at + d, { type: 'square', freq: [220, 90], dur: 0.09, gain: 0.22 })); },
  squeak(ctx, out, at) { tone(ctx, out, at, { freq: [1300, 2100, 1600], dur: 0.14, gain: 0.25 }); },
  pop(ctx, out, at) { tone(ctx, out, at, { freq: [380, 1100], dur: 0.09, gain: 0.4 }); },
  jingle(ctx, out, at) { [0, 0.09, 0.2].forEach((d, i) => { tone(ctx, out, at + d, { freq: [1900 + i * 220, 1880 + i * 220], dur: 0.35, gain: 0.14 }); tone(ctx, out, at + d, { freq: [2850 + i * 220, 2840], dur: 0.2, gain: 0.07 }); }); },
  right(ctx, out, at) { [523, 659, 784, 1047].forEach((f, i) => tone(ctx, out, at + i * 0.11, { type: 'triangle', freq: [f, f], dur: 0.25, gain: 0.3 })); },
  wrong(ctx, out, at) { [300, 220].forEach((f, i) => tone(ctx, out, at + i * 0.17, { type: 'triangle', freq: [f, f * 0.9], dur: 0.2, gain: 0.3 })); },
};

let ctx = null;
export function play(name, pitch) {
  const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  if (!Audio || muted()) return;
  try {
    ctx ??= new Audio();
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    SOUNDS[name](ctx, ctx.destination, ctx.currentTime + 0.01, pitch);
  } catch { /* máy không phát được thì thôi */ }
}
