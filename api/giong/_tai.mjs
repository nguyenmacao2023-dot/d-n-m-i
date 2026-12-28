// Chạy lúc Vercel dựng web (vercel-build): tải bộ giọng về api/giong/bo-giong, vì tệp 130 MB không để trong kho mã được.
// Tải hỏng thì web vẫn lên bình thường, /api/giong báo chưa sẵn sàng và Sen đọc bằng giọng có sẵn của điện thoại.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11';
const FROM = `https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/${NAME}.tar.bz2`;
// Đúng từng tệp đã nghe thử. Khác một chữ là không dùng.
const FILES = {
  'duration_predictor.int8.onnx': 'c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db',
  'text_encoder.int8.onnx': 'c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff',
  'vector_estimator.int8.onnx': '20cd86fa5c6effedfda0e7cffe5b0569ca401c440a0c3a1d72bf39286c0db3fd',
  'vocoder.int8.onnx': 'e923d60f53f95eb1ce235f1dc33ec56d9c057823c96fa6f8acf98f32b0da6152',
  'tts.json': '42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09',
  'unicode_indexer.bin': '8402ca48e5189a8950138580b0fff64db6f072f24ac07cd54ba8b2fbb9883b30',
  'voice.bin': '67d5209b0ee8ce6c74105ffbe12fe6a7628aea3b4ba2fcb308a4a67938a93ce8',
  LICENSE: '0dfe0d0ba84416fe3879d9a34f4909d8d0137c78d1e95834177b0414ac096fa2',
};
const home = fileURLToPath(new URL('./bo-giong/', import.meta.url));
const good = (dir) => Object.entries(FILES).every(([name, hash]) => existsSync(join(dir, name)) && createHash('sha256').update(readFileSync(join(dir, name))).digest('hex') === hash);

async function fetchVoice() {
  const work = join(tmpdir(), `giong-${process.pid}`);
  mkdirSync(work, { recursive: true });
  try {
    const response = await fetch(FROM, { signal: AbortSignal.timeout(90000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const pack = join(work, 'giong.tar.bz2');
    writeFileSync(pack, Buffer.from(await response.arrayBuffer()));
    // Máy dựng web có khi thiếu bzip2: python3 tự mở được.
    try { execFileSync('tar', ['xjf', pack, '-C', work], { stdio: 'pipe' }); } catch {
      execFileSync('python3', ['-I', '-c', 'import sys, tarfile; tarfile.open(sys.argv[1]).extractall(sys.argv[2], filter="data")', pack, work], { stdio: 'inherit' });
    }
    const got = join(work, NAME);
    if (!good(got)) throw new Error('tệp tải về không đúng bản đã nghe thử');
    rmSync(home, { recursive: true, force: true });
    mkdirSync(home, { recursive: true });
    for (const name of Object.keys(FILES)) { try { renameSync(join(got, name), join(home, name)); } catch { writeFileSync(join(home, name), readFileSync(join(got, name))); } }
  } finally { rmSync(work, { recursive: true, force: true }); }
}
if (good(home)) console.log('giọng Sen: đã có sẵn');
else for (let turn = 1; turn <= 3; turn++) {
  try { await fetchVoice(); console.log('giọng Sen: đã tải xong'); break; } catch (error) { console.warn(`giọng Sen: lần ${turn} chưa tải được: ${error.message}`); }
}
