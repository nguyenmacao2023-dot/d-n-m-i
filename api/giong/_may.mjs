// Bộ tạo tiếng Supertonic 3 (Supertone, mã mở) chạy bằng sherpa-onnx. Tệp giọng do _tai.mjs tải về lúc Vercel dựng web, nằm trong thư mục "bo-giong".
import { access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

export const HOME = fileURLToPath(new URL('./bo-giong/', import.meta.url));
// Giọng số 1 chủ chợ chọn ngày 29/12/2026: nữ dịu dàng. Đổi giọng: sid 0-4 là nữ, 5-9 là nam.
// 6 bước: rõ như 10 bước (máy nghe lại 15 câu, sai 4% so với 6%) mà tạo tiếng nhanh hơn 40% (đo 30/12/2026).
const VOICE = { sid: 0, numSteps: 6, speed: 1.08, extra: { lang: 'vi' } };

export async function load() {
  const began = Date.now();
  await access(`${HOME}voice.bin`);
  const [{ default: sherpa }, { Mp3Encoder }] = await Promise.all([import('sherpa-onnx-node'), import('@breezystack/lamejs')]);
  const tts = new sherpa.OfflineTts({ maxNumSentences: 1, model: { numThreads: 1, provider: 'cpu', debug: false, supertonic: {
    durationPredictor: `${HOME}duration_predictor.int8.onnx`, textEncoder: `${HOME}text_encoder.int8.onnx`, vectorEstimator: `${HOME}vector_estimator.int8.onnx`,
    vocoder: `${HOME}vocoder.int8.onnx`, ttsJson: `${HOME}tts.json`, unicodeIndexer: `${HOME}unicode_indexer.bin`, voiceStyle: `${HOME}voice.bin` } } });
  const make = async (text) => {
    const { samples, sampleRate } = await tts.generateAsync({ text, enableExternalBuffer: false, generationConfig: VOICE });
    return toMp3(trim(samples, sampleRate), sampleRate, Mp3Encoder);
  };
  // Máy chỉ có một nhân: làm lần lượt, hai câu cùng lúc thì cả hai cùng chậm.
  let last = Promise.resolve();
  const say = (text) => { const mine = last.then(() => make(text)); last = mine.catch(() => {}); return mine; };
  const loaded = Date.now() - began;
  await say('Dạ.'); // lần tạo đầu chậm hơn hẳn, làm luôn lúc khởi động
  return { say, took: { load: loaded, first: Date.now() - began - loaded } };
}
/** Bộ giọng chừa khoảng lặng dài ở hai đầu: bỏ bớt cho các câu nối nhau tự nhiên. */
function trim(samples, rate) {
  let top = 0;
  for (const x of samples) top = Math.max(top, Math.abs(x));
  const loud = (x) => Math.abs(x) > top * 0.02;
  let from = 0, to = samples.length - 1;
  while (from < to && !loud(samples[from])) from++;
  while (to > from && !loud(samples[to])) to--;
  return samples.subarray(Math.max(0, from - Math.round(rate * 0.04)), Math.min(samples.length, to + Math.round(rate * 0.22)));
}
function toMp3(samples, rate, Mp3Encoder) {
  let top = 0.01;
  for (const x of samples) top = Math.max(top, Math.abs(x));
  const gain = Math.min(4, 0.9 / top) * 32767; // câu nào cũng to như nhau
  const pcm = Int16Array.from(samples, (x) => x * gain);
  const encoder = new Mp3Encoder(1, rate, 64);
  const out = [];
  for (let i = 0; i < pcm.length; i += 1152) out.push(Buffer.from(encoder.encodeBuffer(pcm.subarray(i, i + 1152))));
  out.push(Buffer.from(encoder.flush()));
  return Buffer.concat(out);
}
