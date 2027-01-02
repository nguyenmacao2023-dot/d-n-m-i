// Nhận ra câu hỏi về đồ của chính người hỏi (tin đã đăng, tin đã lưu, tìm kiếm đã lưu, cửa hàng, gợi ý nhận được) và câu dặn Sen nhớ, quên.
// Viết hẹp: câu hỏi cách làm ("tin đã lưu xem ở đâu") vẫn để phần hướng dẫn trả lời.
import { fold } from './format.js';
import { AREA_ALIASES } from '../data/tu-dong-nghia.js';

const plain = (text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
const ME = '(?:minh|toi|tui|em|chi|anh|co|chu)';
const HOW = /\b(lam sao|lam the nao|cach|o dau|cho nao|sao khong|khong thay|bi mat|bi an|bi go|bi xoa|duoc khong|co duoc)\b/;
const END = '(?: (?:sen|vay|a|nhi|ha|voi|di|nha|nhe|giup|gium|khong|chua|roi|sao|the nao|ra sao|nao))*$';
const KINDS = [
  ['offers', new RegExp(`\\b(co )?(ai|nguoi nao) (da )?(goi y|gioi thieu|de nghi)\\b.*\\bcho (tin (tim |can )?(cua )?)?${ME}\\b|\\btin (tim|can)[a-z ]* (cua )?${ME} (da )?co (ai|may nguoi|bao nhieu) (goi y|gioi thieu)`)],
  ['shop', new RegExp(`\\b(cua hang|quan|tiem|shop)( cua)? ${ME}\\b.*\\b(sao roi|the nao|ra sao|may nguoi|bao nhieu (nguoi|luot)|co ai|luot xem|theo doi|tuan nay|dao nay)\\b|\\b(tuan nay|dao nay) (cua hang|quan|tiem|shop)( cua)? ${ME}\\b`)],
  ['searches', new RegExp(`^(?:sen oi )?(?:xem |coi |mo |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?tim kiem (?:${ME} )?da luu(?: cua ${ME})?${END}|\\b${ME} (dang )?(luu|theo doi|bat chuong)( nhung| may| cac)? tim kiem (nao|gi)\\b`)],
  ['saved', new RegExp(`^(?:sen oi )?(?:xem |coi |mo |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?tin (?:${ME} )?(?:da |dang )?(?:luu|tha tim)(?: cua ${ME})?(?: (?:con|co con|het chua|ban chua))?${END}|\\b${ME} (da |dang )?luu (may|bao nhieu|nhung) tin( nao| gi)?\\b`)],
  ['pins', new RegExp(`^(?:sen oi )?(?:xem |coi |mo |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?(?:ghim|diem (?:da )?ghim|ban do ca nhan)(?: cua)? ${ME}${END}|\\b(?:hom nay |tuan nay )?${ME} co (?:ghim|diem) nao (?:can nho|sap toi han|nhac hen)\\b|\\b(?:ghim|diem da ghim) nao (?:cua ${ME} )?(?:sap|gan) toi han\\b`)],
  ['my_groups', new RegExp(`^(?:sen oi )?(?:xem |coi |mo |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?nhom(?: tuong tro)? cua ${ME}${END}|\\b${ME} (?:dang )?(?:tham gia|vao) (?:nhung|may|bao nhieu) nhom( nao| gi)?\\b`)],
  ['ads', new RegExp(`^(?:sen oi )?(?:xem |coi |kiem tra |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?(?:tin|bai)(?: dang)?(?: cua)? ${ME}(?: (?:da )?dang)?(?: (?:sao roi|the nao|ra sao|con han|con hien|con khong|het han chua|co ai xem|con may ngay))?${END}|\\b${ME} (da |dang )?(dang|co) (may|bao nhieu) (tin|bai)\\b|\\btin nao (cua ${ME} )?(sap|gan) het han\\b|\\btin (cua )?${ME} (khi nao|bao gio|con may ngay|con bao lau)( thi| nua)* het han\\b`)],
];
/** 'ads' | 'saved' | 'searches' | 'shop' | 'offers' | 'pins' | 'my_groups' | null. */
export function mineAsked(text) {
  const said = plain(text);
  if (said.split(' ').length > 16 || HOW.test(said)) return null;
  return KINDS.find(([, re]) => re.test(said))?.[0] ?? null;
}

const GRP_CAT_MATCH = [
  ['nhau', /\b(nhau|lai rai|an dem|uong bia|quan oc)\b/],
  ['di-choi', /\b(di choi|chup anh|ca phe|du lich|phuot|bien)\b/],
  ['lam-viec', /\b(lam viec|ca dem|dong nghiep|viec lam)\b/],
  ['ban-be', /\b(ban be|ban moi|dong huong|ket ban)\b/],
  ['o-ghep', /\b(o ghep|hang xom|share phong|cung khu)\b/],
  ['khac', /\b(tuong tro|ho tro|giup nhau)\b/],
];
const EXT_GRP = /\b(facebook|fb|zalo|wechat|telegram|whatsapp|nhom chat|hoi thoai|tao nhom)\b/;

/** Nhận câu hỏi tìm nhóm tương trợ công khai: { category, area, meetup } hoặc null. */
export function groupAsked(text) {
  const said = plain(text);
  const raw = String(text ?? '').toLowerCase();
  if (!said || said.split(' ').length > 18 || HOW.test(said) || EXT_GRP.test(said)) return null;
  if (new RegExp(`\\bnhom(?: tuong tro)? cua ${ME}\\b`).test(said)) return null;
  const hasGroup = /\b(nhom|keo hen)\b/.test(said) || /\bhoi (nhau|di choi|ban be|o ghep|lam viec)\b/.test(said);
  if (!hasGroup) return null;
  const hasIntent = /\b(co|tim|xem|goi y|gioi thieu|tham gia|vao|cuoi tuan|nhom nao|hoi nao|keo nao)\b/.test(said)
    || /\b(nhom|hoi) (nhau|di choi|lam viec|ban be|o ghep|an dem|ca phe|tuong tro|ho tro)\b/.test(said);
  if (!hasIntent) return null;
  const category = GRP_CAT_MATCH.find(([, re]) => re.test(said))?.[0] ?? '';
  let area = '';
  for (const [id, aliases] of Object.entries(AREA_ALIASES)) {
    if (aliases.some((a) => {
      const k = plain(a);
      return k ? (new RegExp(`\\b${k}\\b`).test(said) || (/[\p{Script=Han}]/u.test(a) && raw.includes(a))) : false;
    })) { area = id; break; }
  }
  return { category, area, meetup: /\b(keo|hen gap|cuoi tuan|di choi)\b/.test(said) };
}

const KEEP = /^(?:sen (?:oi )?)?(?:(?:hay |nho )?(?:ghi nho|nho (?:gium|giup|dum|ho|cho|la|rang|lay|ky))|ghi lai (?:gium|giup|dum|ho|cho))(?: (?:gium|giup|dum|ho|cho))?(?: (?:minh|toi|tui|em))?(?: (?:la|rang|nha|nhe|dieu nay|cai nay))* /;
/** "nhớ giùm mình là mình ở Taipa" → "mình ở Taipa" (giữ dấu); không phải câu dặn nhớ thì null. */
export function rememberAsked(text) {
  const words = text.trim().split(/\s+/);
  const lead = plain(text).match(KEEP)?.[0];
  if (!lead || words.length > 30) return null;
  const note = words.slice(lead.trim().split(' ').length).join(' ').replace(/[.!\s]+$/u, '');
  return note.split(/\s+/).length >= 2 && !/\?$/.test(note) ? note : null;
}
/** Hỏi Sen đang nhớ gì về mình. */
export const recallAsked = (text) => /^(sen (oi )?)?((sen|em|ban) )?(dang |con |da )?(nho|ghi nho|biet) (duoc )?(nhung )?(gi|dieu gi) (ve|cua) (minh|toi|tui|em)( roi)?( (sen|vay|a|nhi|ha|khong))*$/.test(plain(text));
/** Bảo Sen quên hết điều đã dặn nhớ. */
export const forgetAsked = (text) => /^(sen (oi )?)?(quen het( di| nha| nhe)*|((hay |lam on )?(quen|xoa|bo)( het| sach)?( di)? (nhung |cac |may )?(dieu|chuyen|thu|cai)( gi)? ((sen|em|ban) )?(da |dang )?(ghi )?nho( ve (minh|toi|tui|em))?)|dung (ghi )?nho( gi)?( ve (minh|toi|tui|em))? nua)( (di|nha|nhe|sen|het))*$/.test(plain(text));
