// Người hỏi đang viết tiếng gì: Sen phục vụ bốn cộng đồng (Việt, Philippines, Indonesia, Trung Quốc) và khách nói tiếng Anh.
// Chỉ đoán khi chắc: câu tiếng Việt không dấu không được nhận nhầm, nên chỉ dùng những chữ tiếng Việt không có.
const MARKS = /[\u0300-\u0303\u0306\u0309\u031B\u0323]|đ/; // dấu thanh, dấu ă ơ ư, chữ đ
const viet = (text) => MARKS.test(String(text ?? '').toLowerCase().normalize('NFD'));
const HAN = /\p{Script=Han}/u;
const set = (s) => new Set(s.split(' '));
const WORDS = {
  tl: set('ang mga ako ikaw kayo siya saan paano magkano wala hindi gusto kailangan salamat naman yung dito doon bahay trabaho kumusta kuwarto kwarto meron mayroon pwede puwede bakit kailan ano sino po opo lang rin din pera bili benta upa malapit mura hanap naghahanap pano nasaan pa-help tulong kabayan pinoy palitan piso ngayon bukas amo sahod padala magpadala panahon oras paki pakiusap gawin'),
  id: set('saya aku kamu anda yang apa bagaimana gimana dimana berapa ada tidak nggak gak cari mencari kerja pekerjaan kamar terima kasih bisa untuk ini itu tolong sewa murah dekat rumah makan halo mohon dengan dari sudah belum kapan siapa kenapa jual beli uang kirim butuh ingin bantu apakah lowongan kost kos cara ganti kata sandi akun daftar masuk harga hari besok cuaca jam buka tutup tempat orang bahasa gaji majikan paspor habis perpanjang mana bayar bulan harus hampir alamat kantor'),
  en: set('what where how when why who which is are does you your want need find looking please have has there any near cheap rent buy sell hello this that with and for from about much many could would should help thanks thank room job price open close time last next today tomorrow weather money send work'),
};
// Chữ tiếng Việt không dấu cũng có ("may", "ba", "can"): chỉ tính thêm khi câu đã có chữ chắc chắn.
const WEAK = { tl: set('may ba sa ng ko mo na ay at ka ito'), id: set('di ke mau dan ya kan lagi juga'), en: set('i a the to in can my do it of on me') };
/** 'vi' | 'zh' | 'tl' | 'id' | 'en' | null (không chắc, thường là tiếng Việt không dấu hay câu quá ngắn). */
export function tongueOf(text) {
  const said = String(text ?? '').normalize('NFC').toLowerCase();
  if (HAN.test(said)) return 'zh';
  if (viet(said)) return 'vi';
  const words = said.split(/[^a-z'-]+/).filter(Boolean);
  let best = null;
  for (const [id, list] of Object.entries(WORDS)) {
    const sure = words.filter((w) => list.has(w)).length;
    const weak = words.filter((w) => WEAK[id].has(w)).length;
    const ok = sure >= 2 ? (sure + weak) / words.length >= 0.34 : sure === 1 && weak >= 2 && (sure + weak) / words.length >= 0.5;
    if (ok && (!best || sure + weak > best.n)) best = { id, n: sure + weak };
  }
  return best?.id ?? null;
}
/** Câu ngắn không rõ tiếng gì ("ok", "taipa", "2000") nối theo câu trước: giữ tiếng của câu trước. */
export const keepsTongue = (text) => !viet(text) && String(text ?? '').trim().split(/\s+/).length <= 3;
