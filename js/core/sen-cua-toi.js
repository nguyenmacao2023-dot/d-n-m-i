// Nhận ra câu hỏi về đồ của chính người hỏi (tin đã đăng, tin đã lưu, tìm kiếm đã lưu, cửa hàng, gợi ý nhận được) và câu dặn Sen nhớ, quên.
// Viết hẹp: câu hỏi cách làm ("tin đã lưu xem ở đâu") vẫn để phần hướng dẫn trả lời.
import { fold } from './format.js';

const plain = (text) => fold(text).replace(/[^a-z0-9]+/g, ' ').trim();
const ME = '(?:minh|toi|tui|em|chi|anh|co|chu)';
const HOW = /\b(lam sao|lam the nao|cach|o dau|cho nao|sao khong|khong thay|bi mat|bi an|bi go|bi xoa|duoc khong|co duoc)\b/;
const END = '(?: (?:sen|vay|a|nhi|ha|voi|di|nha|nhe|giup|gium|khong|chua|roi|sao|the nao|ra sao|nao))*$';
const KINDS = [
  ['offers', new RegExp(`\\b(co )?(ai|nguoi nao) (da )?(goi y|gioi thieu|de nghi)\\b.*\\bcho (tin (tim |can )?(cua )?)?${ME}\\b|\\btin (tim|can)[a-z ]* (cua )?${ME} (da )?co (ai|may nguoi|bao nhieu) (goi y|gioi thieu)`)],
  ['shop', new RegExp(`\\b(cua hang|quan|tiem|shop)( cua)? ${ME}\\b.*\\b(sao roi|the nao|ra sao|may nguoi|bao nhieu (nguoi|luot)|co ai|luot xem|theo doi|tuan nay|dao nay)\\b|\\b(tuan nay|dao nay) (cua hang|quan|tiem|shop)( cua)? ${ME}\\b`)],
  ['searches', new RegExp(`^(?:sen oi )?(?:xem |coi |mo |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?tim kiem (?:${ME} )?da luu(?: cua ${ME})?${END}|\\b${ME} (dang )?(luu|theo doi|bat chuong)( nhung| may| cac)? tim kiem (nao|gi)\\b`)],
  ['saved', new RegExp(`^(?:sen oi )?(?:xem |coi |mo |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?tin (?:${ME} )?(?:da |dang )?(?:luu|tha tim)(?: cua ${ME})?(?: (?:con|co con|het chua|ban chua))?${END}|\\b${ME} (da |dang )?luu (may|bao nhieu|nhung) tin( nao| gi)?\\b`)],
  ['ads', new RegExp(`^(?:sen oi )?(?:xem |coi |kiem tra |cho ${ME} (?:xem|coi) )?(?:(?:cac|may|nhung) )?(?:tin|bai)(?: dang)?(?: cua)? ${ME}(?: (?:da )?dang)?(?: (?:sao roi|the nao|ra sao|con han|con hien|con khong|het han chua|co ai xem|con may ngay))?${END}|\\b${ME} (da |dang )?(dang|co) (may|bao nhieu) (tin|bai)\\b|\\btin nao (cua ${ME} )?(sap|gan) het han\\b|\\btin (cua )?${ME} (khi nao|bao gio|con may ngay|con bao lau)( thi| nua)* het han\\b`)],
];
/** 'ads' | 'saved' | 'searches' | 'shop' | 'offers' | null. */
export function mineAsked(text) {
  const said = plain(text);
  if (said.split(' ').length > 16 || HOW.test(said)) return null;
  return KINDS.find(([, re]) => re.test(said))?.[0] ?? null;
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
