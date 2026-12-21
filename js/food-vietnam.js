/* Food directory UI: browse, inspect, locate and contact only. No cart/order/checkout. */
(() => {
'use strict';
const dishes = window.FOOD_VIETNAM_DATA || [];
const stores = window.FOOD_VIETNAM_STORES || {};
const $ = (s, root=document) => root.querySelector(s);
const $$ = (s, root=document) => [...root.querySelectorAll(s)];
const dictionary = {
 vi:{
  back:'Trang chủ',eyebrow:'KHÁM PHÁ MÓN NGON',heroTitle:'Món ngon Việt,<br><em>gần bạn hơn.</em>',heroText:'Khám phá món ăn, xem thông tin quán và liên hệ trực tiếp với người bán.',
  searchPlaceholder:'Tìm món ăn hoặc tên quán...',openFilter:'Đang mở cửa',availableFilter:'Còn món',pinnedFilter:'Có ghim bản đồ',directory:'SỔ TAY ẨM THỰC',allDishes:'Tất cả món ngon',
  catAll:'Tất cả',catPho:'Phở & Bún',catRice:'Cơm & Xôi',catBanhmi:'Bánh mì',catSnack:'Ăn vặt',catDrink:'Đồ uống',catSpecial:'Đặc sản',
  pho:'Phở & Bún',rice:'Cơm & Xôi',banhmi:'Bánh mì',snack:'Ăn vặt',drink:'Đồ uống',special:'Đặc sản',
  available:'Còn món',soldout:'Hết món',seasonal:'Theo thời vụ',open:'Đang mở cửa',closed:'Tạm nghỉ',reference:'Giá tham khảo',perItem:'',items:'món',
  emptyTitle:'Chưa tìm thấy món phù hợp',emptyText:'Thử đổi từ khóa hoặc bỏ bớt bộ lọc nhé.',resetFilters:'Xóa bộ lọc',
  footerText:'Chỉ trưng bày & tra cứu · Không đặt món, không thanh toán.',backToCommunity:'Về cộng đồng Macao ↗',
  detail:'Chi tiết món ăn',storeInfo:'THÔNG TIN CỬA HÀNG',sellerInfo:'THÔNG TIN NGƯỜI BÁN',location:'Vị trí cửa hàng',contact:'Liên hệ',todayHours:'Giờ hoạt động',note:'Ghi chú',mapTitle:'Bản đồ cửa hàng',openMap:'Mở ghim trên Google Maps ↗',
  noPin:'Chưa có ghim bản đồ chính xác',searchAddress:'Tìm địa chỉ trên Google Maps ↗',address:'Địa chỉ đầy đủ',owner:'Chủ quán / người phụ trách',phone:'Điện thoại',zalo:'Zalo',whatsapp:'WhatsApp',messenger:'Messenger',facebook:'Facebook',tiktok:'TikTok',website:'Website',daysOff:'Ngày nghỉ',copy:'Sao chép',call:'Gọi',copied:'Đã sao chép vào clipboard',copyFailed:'Không thể sao chép tự động. Vui lòng sao chép thủ công.',noInfo:'Chưa cung cấp',pinAvailable:'Có ghim bản đồ',pinMissing:'Chưa có ghim chính xác',openStatus:'Đang mở cửa',closedStatus:'Đã đóng cửa',mapHint:'Vị trí hiển thị theo tọa độ cửa hàng được cung cấp.',addressHint:'Đây là tìm kiếm theo địa chỉ, không phải ghim vị trí chính xác.',mapSearch:'Tìm địa chỉ cửa hàng',seasonalStatus:'Theo thời vụ',soldStatus:'Hết món hôm nay',availableStatus:'Còn món hôm nay'
 },
 en:{
  back:'Home',eyebrow:'DISCOVER VIETNAMESE FLAVORS',heroTitle:'Vietnamese comfort food,<br><em>closer to you.</em>',heroText:'Explore dishes, check shop details and contact sellers directly.',
  searchPlaceholder:'Search dishes or shop names...',openFilter:'Open now',availableFilter:'Available',pinnedFilter:'Map pin',directory:'VIETNAMESE FOOD GUIDE',allDishes:'All delicious dishes',
  catAll:'All',catPho:'Pho & Noodles',catRice:'Rice & Sticky Rice',catBanhmi:'Bánh mì',catSnack:'Snacks',catDrink:'Drinks',catSpecial:'Specialties',
  pho:'Pho & Noodles',rice:'Rice & Sticky Rice',banhmi:'Bánh mì',snack:'Snacks',drink:'Drinks',special:'Specialties',
  available:'Available',soldout:'Sold out',seasonal:'Seasonal',open:'Open now',closed:'Temporarily closed',reference:'Reference price',perItem:'',items:'items',
  emptyTitle:'No matching dishes found',emptyText:'Try another search term or remove a filter.',resetFilters:'Clear filters',
  footerText:'Browse & discover only · No ordering or payments.',backToCommunity:'Back to Macau community ↗',
  detail:'Dish details',storeInfo:'SHOP INFORMATION',sellerInfo:'SELLER CONTACT DETAILS',location:'Shop location',contact:'Contact',todayHours:'Opening hours',note:'Note',mapTitle:'Shop map',openMap:'Open Google Maps pin ↗',
  noPin:'No precise map pin yet',searchAddress:'Search address on Google Maps ↗',address:'Full address',owner:'Owner / contact person',phone:'Phone',zalo:'Zalo',whatsapp:'WhatsApp',messenger:'Messenger',facebook:'Facebook',tiktok:'TikTok',website:'Website',daysOff:'Days off',copy:'Copy',call:'Call',copied:'Copied to clipboard',copyFailed:'Could not copy automatically. Please copy manually.',noInfo:'Not provided',pinAvailable:'Map pin available',pinMissing:'No precise pin',openStatus:'Open now',closedStatus:'Closed',mapHint:'Map uses the shop coordinates provided.',addressHint:'This is an address search, not a precise location pin.',mapSearch:'Search shop address',seasonalStatus:'Seasonal availability',soldStatus:'Sold out for today',availableStatus:'Available today'
 }
};
let lang = localStorage.getItem('ctm_food_lang') || 'vi';
if (!dictionary[lang]) lang='vi';
let activeCategory='all', activeFilters=new Set(), currentDish=null, toastTimer;
const categoryDefs=[['all','catAll','✳'],['pho','catPho','🍜'],['rice','catRice','🍚'],['banhmi','catBanhmi','🥖'],['snack','catSnack','🥢'],['drink','catDrink','🧋'],['special','catSpecial','🌶️']];
const categoryEmoji={pho:'🍜',rice:'🍚',banhmi:'🥖',snack:'🥢',drink:'🧋',special:'🌶️'};
const t=k=>dictionary[lang][k] ?? dictionary.vi[k] ?? k;
const escapeHTML=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const formatPrice=n=>new Intl.NumberFormat(lang==='vi'?'vi-VN':'en-US',{maximumFractionDigits:0}).format(n)+' MOP';
function storeFor(d){return stores[d.storeId]||{}}
function categoryLabel(key){return t(key)}
function statusLabel(d){return t(d.status)}
function isAvailable(d){return d.status==='available'}
function isOpen(d){return !!storeFor(d).open}
function filteredDishes(){
 const q=$('#searchInput').value.trim().toLocaleLowerCase(lang==='vi'?'vi':'en');
 return dishes.filter(d=>{
  const s=storeFor(d), searchable=[d.name,d.description,d.detail,s.name,s.area,s.address].join(' ').toLocaleLowerCase();
  if(q&&!searchable.includes(q))return false;
  if(activeCategory!=='all'&&d.category!==activeCategory)return false;
  if(activeFilters.has('open')&&!s.open)return false;
  if(activeFilters.has('available')&&!isAvailable(d))return false;
  if(activeFilters.has('pinned')&&!s.hasPin)return false;
  return true;
 });
}
function renderCategories(){
 $('#categoryTabs').innerHTML=categoryDefs.map(([id,key,emoji])=>`<button class="category-tab ${activeCategory===id?'active':''}" data-category="${id}" aria-pressed="${activeCategory===id}">${emoji} ${t(key)}</button>`).join('');
}
function render(){
 const items=filteredDishes(), sections=$('#foodSections');
 $('#resultCount').textContent=`${items.length} ${t('items')}`;
 $('#resultsTitle').textContent=activeCategory==='all'?t('allDishes'):t(activeCategory);
 $('#emptyState').hidden=items.length!==0; sections.hidden=items.length===0;
 const keys=activeCategory==='all'?['pho','rice','banhmi','snack','drink','special']:[activeCategory];
 sections.innerHTML=keys.map(key=>{
  const group=items.filter(d=>d.category===key); if(!group.length)return '';
  return `<section class="food-section"><div class="section-title"><h3><span class="section-emoji">${categoryEmoji[key]||'🍽️'}</span>${t(key)}</h3><span class="section-count">${group.length} ${t('items')}</span></div><div class="food-list">${group.map(cardHTML).join('')}</div></section>`;
 }).join('');
}
function cardHTML(d){
 const s=storeFor(d), sold=d.status!=='available';
 const badge=d.status==='soldout'?t('soldout'):d.status==='seasonal'?t('seasonal'):'';
 return `<article class="food-card ${sold?'is-unavailable':''}" role="button" tabindex="0" data-dish="${escapeHTML(d.id)}" aria-label="${escapeHTML(d.name)}">
 <div class="food-photo-wrap"><img class="food-photo" src="${escapeHTML(d.image)}" alt="${escapeHTML(d.name)}" loading="lazy" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80'">${badge?`<span class="availability-badge">${escapeHTML(badge)}</span>`:''}</div>
 <div class="food-info"><div class="food-title-row"><h3 class="food-title">${escapeHTML(d.name)}</h3><span class="food-arrow">↗</span></div><p class="food-description">${escapeHTML(d.description)}</p><div class="food-bottom"><span class="food-price">${formatPrice(d.price)} <small>· ${escapeHTML(d.unit.split('/').pop().trim())}</small></span></div><div class="food-meta">${escapeHTML(s.name||t('noInfo'))}<span class="meta-dot">•</span><span class="store-state ${s.open?'':'closed'}">${t(s.open?'open':'closed')}</span></div></div>
 </article>`;
}
function detailHTML(d){
 const s=storeFor(d), statusClass=d.status==='available'?'':d.status==='soldout'?'sold':'seasonal';
 const statusText=d.status==='available'?t('availableStatus'):d.status==='soldout'?t('soldStatus'):t('seasonalStatus');
 return `<img class="detail-cover" src="${escapeHTML(d.image)}" alt="${escapeHTML(d.name)}" onerror="this.onerror=null;this.src='https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80'">
 <div class="detail-heading"><span class="eyebrow">${t('detail')}</span><h2 id="detailName">${escapeHTML(d.name)}</h2><div class="detail-price">${formatPrice(d.price)} <small>· ${escapeHTML(d.unit)}</small></div></div>
 <p class="detail-description">${escapeHTML(d.detail)}</p><div class="status-line ${statusClass}"><span>●</span>${statusText}</div><div class="tag-row">${d.tags.map(tag=>`<span class="food-tag">${escapeHTML(tag)}</span>`).join('')}</div>
 <div class="eyebrow">${t('storeInfo')}</div><div class="store-panel"><div class="store-avatar">${escapeHTML(s.avatar||'🏪')}</div><div class="store-panel-main"><h3>${escapeHTML(s.name||t('noInfo'))}</h3><div class="store-area">⌖ ${escapeHTML(s.area||t('noInfo'))}</div><span class="open-status ${s.open?'':'closed'}">● ${t(s.open?'openStatus':'closedStatus')}</span><div class="store-hours">◷ ${t('todayHours')}: ${escapeHTML(s.hours||t('noInfo'))}</div><div class="store-note">${t('note')}: ${escapeHTML(s.note||t('noInfo'))}</div></div></div>`;
}
function openDetail(id){
 const d=dishes.find(x=>x.id===id); if(!d)return;
 currentDish=d; $('#detailContent').innerHTML=detailHTML(d); showOverlay('detailOverlay');
}
function showOverlay(id){$( '#'+id).hidden=false;document.body.classList.add('no-scroll')}
function hideOverlay(id){$('#'+id).hidden=true;if(!$$('.overlay').some(el=>!el.hidden))document.body.classList.remove('no-scroll')}
function openMap(){
 if(!currentDish)return;const s=storeFor(currentDish);$('#mapTitle').textContent=s.name||t('mapTitle');
 if(s.hasPin&&Number.isFinite(s.lat)&&Number.isFinite(s.lng)){
  const src=`https://www.openstreetmap.org/export/embed.html?bbox=${s.lng-.012}%2C${s.lat-.008}%2C${s.lng+.012}%2C${s.lat+.008}&layer=mapnik&marker=${s.lat}%2C${s.lng}`;
  const g=`https://www.google.com/maps/search/?api=1&query=${s.lat}%2C${s.lng}`;
  $('#mapContent').innerHTML=`<iframe class="map-frame" title="${escapeHTML(t('mapTitle'))}" loading="lazy" src="${src}"></iframe><p class="map-address">${escapeHTML(s.address)}</p><a class="map-open-link" href="${g}" target="_blank" rel="noopener">${t('openMap')}</a><p class="contact-footnote">${t('mapHint')}</p>`;
 }else{
  const q=encodeURIComponent(`${s.name||''} ${s.address||s.area||''} Macau`);
  $('#mapContent').innerHTML=`<div class="map-note">${t('noPin')}</div><p class="map-address">${escapeHTML(s.address||s.area||t('noInfo'))}</p><p class="contact-footnote">${t('addressHint')}</p><a class="map-open-link" href="https://www.google.com/maps/search/?api=1&query=${q}" target="_blank" rel="noopener">${t('searchAddress')}</a>`;
 }
 showOverlay('mapOverlay');
}
function contactRow(icon,label,value,actions=''){
 const v=value||t('noInfo');
 return `<div class="contact-row"><span class="contact-icon">${icon}</span><div class="contact-row-main"><span class="contact-label">${label}</span><span class="contact-value">${escapeHTML(v)}</span></div>${actions}</div>`;
}
function actionButton(text,action,href){return href?`<a class="mini-action" href="${escapeHTML(href)}" target="_blank" rel="noopener">${text}</a>`:`<button class="mini-action" data-copy="${escapeHTML(action)}">${text}</button>`}
function openContact(){
 if(!currentDish)return;const s=storeFor(currentDish);
 const phoneActions=s.phone?`${actionButton(t('call'),'','tel:'+s.phone)}${actionButton(t('copy'),s.phone)}`:'';
 const addrActions=s.address?actionButton(t('copy'),s.address):'';
 const rows=[
  contactRow('☎',t('phone'),s.phone,phoneActions),
  contactRow('Z',t('zalo'),s.zalo,s.zalo?actionButton(t('copy'),s.zalo):''),
  contactRow('W',t('whatsapp'),s.whatsapp,s.whatsapp?actionButton(t('call'),'','https://wa.me/'+s.whatsapp.replace(/\D/g,'')):''),
  contactRow('↗',t('messenger'),s.messenger,s.messenger?actionButton('Open','',s.messenger.startsWith('http')?s.messenger:'https://'+s.messenger):''),
  contactRow('f',t('facebook'),s.facebook,s.facebook?actionButton('Open','',s.facebook.startsWith('http')?s.facebook:'https://'+s.facebook):''),
  contactRow('♪',t('tiktok'),s.tiktok,s.tiktok?actionButton('Open','',s.tiktok.startsWith('http')?s.tiktok:'https://www.tiktok.com/'+s.tiktok.replace(/^@/, '@')):''),
  contactRow('⌘',t('website'),s.website,s.website?actionButton('Open','',s.website.startsWith('http')?s.website:'https://'+s.website):''),
  contactRow('⌖',t('address'),s.address,addrActions),
  contactRow('◷',t('todayHours'),s.hours),
  contactRow('—',t('daysOff'),s.daysOff)
 ].join('');
 $('#contactTitle').textContent=s.name||t('contact');
 $('#contactContent').innerHTML=`<div class="contact-store-header"><div class="store-avatar">${escapeHTML(s.avatar||'🏪')}</div><div><h3>${escapeHTML(s.name||t('noInfo'))}</h3><p>${t('owner')}: ${escapeHTML(s.owner||t('noInfo'))}</p><p>${escapeHTML(s.area||'')}</p></div></div><div class="contact-list">${rows}</div><p class="contact-footnote">${t('note')}: ${escapeHTML(s.note||t('noInfo'))}</p>`;
 showOverlay('contactOverlay');
}
async function copyText(value){
 try{await navigator.clipboard.writeText(value);showToast(t('copied'))}
 catch(e){const area=document.createElement('textarea');area.value=value;area.style.position='fixed';area.style.opacity='0';document.body.append(area);area.select();const ok=document.execCommand('copy');area.remove();showToast(ok?t('copied'):t('copyFailed'))}
}
function showToast(msg){const el=$('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2200)}
function applyLanguage(){
 document.documentElement.lang=lang;$('#languageSelect').value=lang;
 $$('[data-i18n]').forEach(el=>{const key=el.dataset.i18n;if(key==='heroTitle')el.innerHTML=t(key);else el.textContent=t(key)});
 $$('[data-i18n-placeholder]').forEach(el=>el.placeholder=t(el.dataset.i18nPlaceholder));
 renderCategories();render();
 if(currentDish&&!$('#detailOverlay').hidden)$('#detailContent').innerHTML=detailHTML(currentDish);
 if(currentDish&&!$('#mapOverlay').hidden)openMap();
 if(currentDish&&!$('#contactOverlay').hidden)openContact();
}
$('#languageSelect').addEventListener('change',e=>{lang=e.target.value==='en'?'en':'vi';localStorage.setItem('ctm_food_lang',lang);applyLanguage()});
$('#searchInput').addEventListener('input',()=>{$('#clearSearch').hidden=!$('#searchInput').value;render()});
$('#clearSearch').addEventListener('click',()=>{$('#searchInput').value='';$('#clearSearch').hidden=true;render();$('#searchInput').focus()});
$('#categoryTabs').addEventListener('click',e=>{const b=e.target.closest('[data-category]');if(!b)return;activeCategory=b.dataset.category;renderCategories();render()});
$$('[data-filter]').forEach(b=>b.addEventListener('click',()=>{const key=b.dataset.filter;activeFilters.has(key)?activeFilters.delete(key):activeFilters.add(key);b.setAttribute('aria-pressed',String(activeFilters.has(key)));render()}));
$('#foodSections').addEventListener('click',e=>{const card=e.target.closest('[data-dish]');if(card)openDetail(card.dataset.dish)});
$('#foodSections').addEventListener('keydown',e=>{const card=e.target.closest('[data-dish]');if(card&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openDetail(card.dataset.dish)}});
$('#resetFilters').addEventListener('click',()=>{activeCategory='all';activeFilters.clear();$('#searchInput').value='';$('#clearSearch').hidden=true;$$('[data-filter]').forEach(b=>b.setAttribute('aria-pressed','false'));renderCategories();render()});
$('#locationAction').addEventListener('click',openMap);$('#contactAction').addEventListener('click',openContact);
document.addEventListener('click',e=>{
 const close=e.target.closest('[data-close]');if(close){hideOverlay(close.dataset.close==='detail'?'detailOverlay':close.dataset.close==='map'?'mapOverlay':'contactOverlay');return}
 const cp=e.target.closest('[data-copy]');if(cp){copyText(cp.dataset.copy);return}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('#contactOverlay').hidden)hideOverlay('contactOverlay');else if(!$('#mapOverlay').hidden)hideOverlay('mapOverlay');else if(!$('#detailOverlay').hidden)hideOverlay('detailOverlay')}});
applyLanguage();
})();