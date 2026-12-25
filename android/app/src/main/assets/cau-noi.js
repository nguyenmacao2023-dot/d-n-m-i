// Chạy trước mọi mã của trang, chỉ trong app Android. Bù những việc WebView thiếu so với Chrome: chia sẻ, chép, tải ảnh do trang tự tạo, giữ sáng màn hình, đọc thành tiếng.
// Trang không cần biết mình đang ở trong app: các hàm giữ đúng tên và cách dùng của trình duyệt.
(() => {
  if (window !== window.top) return;
  const put = (on, name, value) => { try { Object.defineProperty(on, name, { value, configurable: true, writable: true }); } catch (error) { console.warn(name, error); } };
  put(navigator, 'standalone', true); // services/install.js: đang mở từ biểu tượng, không mời cài nữa
  const app = globalThis.ChoViet;
  if (!app) return;

  let last = 0;
  const waiting = new Map();
  app.onmessage = ({ data }) => {
    const { id, ok, voices, said } = JSON.parse(data);
    if (voices) synth.fill(voices);
    if (said) finish(said, ok);
    waiting.get(id)?.(ok);
    waiting.delete(id);
  };
  const tell = (message) => app.postMessage(JSON.stringify(message));
  const ask = (message) => new Promise((done, fail) => {
    const id = ++last;
    waiting.set(id, (ok) => (ok ? done() : fail(new DOMException('app', 'NotAllowedError'))));
    tell({ ...message, id });
  });
  const pack = (blob, name = blob.name) => new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done({ name, type: blob.type.split(';')[0], data: reader.result.slice(reader.result.indexOf(',') + 1) });
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

  if (!navigator.share) {
    // Như Chrome: ảnh, video, âm thanh, PDF, chữ thuần. Tệp lịch thì không, để trang tải về và máy mở bằng ứng dụng Lịch.
    const canShare = (d) => Boolean(d && (d.text || d.url || d.title || d.files?.length)) && [...(d.files ?? [])].every((f) => /^(image|video|audio)\/|^application\/pdf$|^text\/plain/.test(f.type));
    put(navigator, 'canShare', canShare);
    put(navigator, 'share', async (d) => {
      if (!canShare(d)) throw new TypeError('share');
      await ask({ k: 'share', title: d.title ?? '', text: [d.text, d.url && new URL(d.url, location.href).href].filter(Boolean).join('\n'), files: await Promise.all([...(d.files ?? [])].map((f) => pack(f))) });
    });
  }

  const board = navigator.clipboard;
  if (board) {
    const write = board.writeText.bind(board);
    put(board, 'writeText', (text) => write(text).catch(() => ask({ k: 'copy', text: String(text) })));
  } else put(navigator, 'clipboard', { writeText: (text) => ask({ k: 'copy', text: String(text) }) });

  // WebView không tải được địa chỉ blob: giữ lại nội dung để đưa cho app lưu.
  const blobs = new Map();
  const { createObjectURL, revokeObjectURL } = URL;
  URL.createObjectURL = (x) => { const url = createObjectURL.call(URL, x); if (x instanceof Blob) blobs.set(url, x); return url; };
  URL.revokeObjectURL = (url) => { blobs.delete(url); revokeObjectURL.call(URL, url); };
  document.addEventListener('click', (e) => {
    const a = e.target instanceof Element && e.target.closest('a[href^="blob:"]');
    const blob = a && blobs.get(a.href);
    if (!blob || !(a.hasAttribute('download') || a.target === '_blank')) return;
    e.preventDefault();
    pack(blob, a.download || blob.name || 'cho-viet').then((file) => ask({ k: 'save', file })).catch((error) => console.warn(error));
  }, true);

  if (!navigator.wakeLock) {
    put(navigator, 'wakeLock', { request: async () => { await ask({ k: 'awake', on: true }); const lock = { released: false, type: 'screen', addEventListener() {}, removeEventListener() {}, async release() { if (lock.released) return; lock.released = true; tell({ k: 'awake', on: false }); } }; return lock; } });
  }

  // Đọc thành tiếng: WebView có sẵn tên hàm nhưng không kêu, nên nhờ giọng của máy. Đổi giọng nói thành chữ thì WebView không làm được: bỏ hẳn để trang không mời dùng.
  const reading = new Map();
  const tellSay = (say, type) => { const event = new Event(type); say[`on${type}`]?.(event); say.dispatchEvent(event); };
  function finish(id, ok) { const say = reading.get(id); if (reading.delete(id)) tellSay(say, ok ? 'end' : 'error'); }
  class Utterance extends EventTarget {
    constructor(text = '') { super(); Object.assign(this, { text: String(text), lang: '', voice: null, rate: 1, pitch: 1, volume: 1, onstart: null, onend: null, onerror: null }); }
  }
  class Synth extends EventTarget {
    #voices = null;
    paused = false;
    pending = false;
    onvoiceschanged = null;
    get speaking() { return reading.size > 0; }
    getVoices() { if (!this.#voices) { this.#voices = []; tell({ k: 'voices' }); } return [...this.#voices]; }
    fill(langs) { this.#voices = langs.map((code) => ({ lang: code, name: code, voiceURI: code, localService: true, default: false })); tellSay(this, 'voiceschanged'); }
    speak(say) { const id = ++last; reading.set(id, say); tell({ k: 'speak', say: id, text: say.text, lang: say.voice?.lang || say.lang || document.documentElement.lang || 'vi-VN', rate: say.rate }); }
    cancel() { const all = [...reading.values()]; reading.clear(); tell({ k: 'hush' }); setTimeout(() => all.forEach((say) => tellSay(say, 'error'))); }
    pause() {}
    resume() {}
  }
  const synth = new Synth();
  put(globalThis, 'speechSynthesis', synth);
  put(globalThis, 'SpeechSynthesisUtterance', Utterance);
  put(globalThis, 'SpeechRecognition', undefined);
  put(globalThis, 'webkitSpeechRecognition', undefined);

  // Thanh trạng thái theo màu của trang (core/theme.js đổi thẻ này theo buổi).
  document.addEventListener('DOMContentLoaded', () => {
    const meta = document.querySelector('meta[name=theme-color]');
    if (!meta) return;
    const paint = () => { if (/^#[0-9a-f]{6}$/i.test(meta.content)) tell({ k: 'bar', color: meta.content }); };
    new MutationObserver(paint).observe(meta, { attributes: true, attributeFilter: ['content'] });
    paint();
  });
})();
