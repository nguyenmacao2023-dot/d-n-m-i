// Mèo Sen đội nón lá, ôm bông sen: hình vẽ riêng bằng SVG, mọi cử động lặp sau 2 giây. Không tải ảnh, không thư viện.
// Tư thế: idle, wave, walk, jump, carry, think, talk, purr, sleep.
const INK='#4b2e24',FUR='#ffb45e',DARK='#e88a35',CREAM='#fff3e0';
const HEAD='M120 44C74 44 38 72 38 114C38 154 74 174 120 174C166 174 202 154 202 114C202 72 166 44 120 44Z';
const BODY='M82 160C66 184 58 222 62 246C64 262 90 266 120 266C150 266 176 262 178 246C182 222 174 184 158 160Z';
function kitten(p,u){
 const P={eyes:'open',mouth:'smile',y:0,sq:1,tilt:0,head:0,ear:0,tail:0,l:0,r:0,fl:0,fr:0,hat:0,extra:'',...p};
 const S=`stroke="${INK}" stroke-width="6" stroke-linejoin="round"`;
 const ln=(d,s,w)=>`<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
 const ear=(flip)=>`<g ${flip?'transform="translate(240 0) scale(-1 1)"':''}><g transform="rotate(${-P.ear} 76 80)"><path d="M50 92L46 34Q47 22 58 28L102 54Z" fill="${FUR}" ${S}/><path d="M60 72L59 46L82 59Z" fill="#ffc9c0" stroke="#ffc9c0" stroke-width="4" stroke-linejoin="round"/></g></g>`;
 const eye=(x)=>P.eyes==='happy'?ln(`M${x-12} 130Q${x} 114 ${x+12} 130`,INK,6.5):P.eyes==='shut'?ln(`M${x-12} 124Q${x} 138 ${x+12} 124`,INK,6.5):`<ellipse cx="${x}" cy="125" rx="9.500" ry="12" fill="${INK}"/><circle cx="${x+3}" cy="120" r="3.800" fill="#fff"/>`;
 const foot=(x,dy)=>`<ellipse cx="${x}" cy="${256+dy}" rx="22" ry="13" fill="${CREAM}" ${S}/>`;
 // Tay giơ lên (up từ 0 tới 1), lòng bàn tay hồng. Tay không giơ thì ôm bông sen.
 const arm=(side,up)=>{const x=120+side*46,px=x+side*(18+up*26),py=212-up*62;const d=`M${x} 212Q${px} ${206-up*14} ${px} ${py}`;return ln(d,INK,36)+ln(d,FUR,24)+`<ellipse cx="${px}" cy="${py-1}" rx="7" ry="6" fill="#ffc9c0"/>`;};
 const hold=(side)=>`<ellipse cx="${120+side*21}" cy="222" rx="15" ry="11" transform="rotate(${-20*side} ${120+side*21} 222)" fill="${FUR}" stroke="${INK}" stroke-width="5"/>`;
 const L=P.l>.05,R=P.r>.05,petal='stroke="#4b2e24" stroke-width="4.500" stroke-linejoin="round"';
 const lotus=L&&R?'':`<g transform="translate(120 206)"><path d="M0 14C-30 14-34-6-32-14C-20-14-10-6 0 14ZM0 14C30 14 34-6 32-14C20-14 10-6 0 14Z" fill="#f58fb0" ${petal}/><path d="M0 14C-18 2-14-20 0-30C14-20 18 2 0 14Z" fill="#ffc0d3" ${petal}/></g>`;
 const mouth=P.mouth==='smile'?ln('M106 152Q113 161 120 151Q127 161 134 152',INK,4.5):P.mouth==='o'?`<ellipse cx="120" cy="156" rx="6" ry="7" fill="#a8324e" stroke="${INK}" stroke-width="4"/>`:`<path d="M107 151Q120 156 133 151Q132 168 120 168T107 151Z" fill="#a8324e" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>`;
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs><clipPath id="${u}h"><path d="${HEAD}"/></clipPath><clipPath id="${u}b"><path d="${BODY}"/></clipPath></defs>
 <g transform="translate(24 17) scale(1.130)"><g transform="translate(0 ${P.y}) rotate(${P.tilt} 120 266) translate(120 266) scale(${2-P.sq} ${P.sq}) translate(-120 -266)">
 <g transform="rotate(${P.tail} 172 244)">${ln('M172 244C214 250 224 214 204 196',INK,31.6)}${ln('M172 244C214 250 224 214 204 196',FUR,20)}</g>
 <path d="${BODY}" fill="${FUR}"/><g clip-path="url(#${u}b)"><ellipse cx="120" cy="232" rx="34" ry="46" fill="${CREAM}"/></g><path d="${BODY}" fill="none" ${S}/>
 ${foot(93,P.fl)}${foot(147,P.fr)}
 ${lotus}${L?'':hold(-1)}${R?'':hold(1)}
 <g transform="rotate(${P.head} 120 172)">${ear(0)}${ear(1)}
 <path d="${HEAD}" fill="${FUR}"/><g clip-path="url(#${u}h)"><path d="M30 118l34 6l-34 10ZM210 118l-34 6l34 10Z" fill="${DARK}"/><ellipse cx="120" cy="158" rx="46" ry="27" fill="${CREAM}"/></g><path d="${HEAD}" fill="none" ${S}/>
 ${eye(84)}${eye(156)}
 <g fill="#ff9d9d" opacity=".75"><ellipse cx="62" cy="147" rx="12" ry="7"/><ellipse cx="178" cy="147" rx="12" ry="7"/></g>
 <path d="M113 138h14q0 8-7 9q-7-1-7-9Z" fill="#e8707c" stroke="#e8707c" stroke-width="2" stroke-linejoin="round"/>${mouth}
 <g transform="translate(0 ${P.hat}) rotate(${P.hat*.5} 120 80)"><path d="M120 2C126 2 130 6 136 12L214 74C218 80 214 84 206 85C150 94 90 94 34 85C26 84 22 80 26 74L104 12C110 6 114 2 120 2Z" fill="#f7e2a8" ${S}/>${ln('M80 34Q120 44 160 34M54 56Q120 72 186 56','#d3ab57',4)}</g>
 </g>${L?arm(-1,P.l):''}${R?arm(1,P.r):''}
 </g></g>${P.extra}</svg>`;
}
/** Hình mèo ở tư thế `action` tại giây thứ `t`; `uid` để hai con mèo trên cùng trang không trùng tên dải màu. */
export function draw(action,t,uid='sc'){
 const s=Math.sin,PI=Math.PI,b=s(t*PI),p={sq:1+b*.016,head:b*1.6,tail:s(t*PI)*9,mouth:'smile'};
 if((t%2)>1.55&&(t%2)<1.72)p.eyes='shut'; if((t%2)>.5&&(t%2)<.7)p.ear=7;
 const spark=(list,col,d)=>list.map(([x,y,k])=>`<path transform="translate(${x} ${y}) scale(${k})" d="${d}" fill="${col}"/>`).join('');
 const HEART='M0 8C-14-2-12-14-4-12Q0-11 0-6Q0-11 4-12C12-14 14-2 0 8Z',STAR='M0-12L3-3 12 0 3 3 0 12-3 3-12 0-3-3Z';
 if(action==='wave')Object.assign(p,{r:1,eyes:'happy',mouth:'open',head:4+s(t*PI*4)*2,tail:s(t*PI*3)*14});
 if(action==='walk'){const k=s(t*PI*3);Object.assign(p,{y:-Math.abs(k)*12,tilt:k*6,fl:-Math.max(0,k)*16,fr:-Math.max(0,-k)*16,tail:k*16});}
 if(action==='jump'){const h=Math.max(0,s(t*PI*2));Object.assign(p,{y:-h*22,sq:1+h*.05,l:h*.8,r:h*.8,eyes:'happy',mouth:'open',extra:spark([[34,90,1.1],[290,110,1.4],[56,240,.8],[284,250,.9]],'#ffc93c',STAR)});}
 if(action==='carry')Object.assign(p,{y:-16+s(t*PI*2)*3,tilt:s(t*PI*2)*8,l:.6,r:.6,fl:6,fr:6,eyes:'open',mouth:'o',tail:s(t*PI*3)*20,ear:6});
 if(action==='think')Object.assign(p,{head:-9+b*2,mouth:'smile',r:.0,extra:[0,1,2].map(i=>`<circle cx="${262+i*19}" cy="${66-i*16}" r="${6+i*2.5}" fill="#1f9d6c" opacity="${((t*2.4)%3.6)>i?1:.2}"/>`).join('')});
 if(action==='talk')Object.assign(p,{mouth:s(t*PI*7)>-.1?'open':'smile',head:s(t*PI*2)*3.5,extra:[0,1,2].map(i=>`<path d="M${284+i*12} ${168-i*10}q${12+i*3} ${18+i*10} 0 ${36+i*20}" fill="none" stroke="#1f9d6c" stroke-width="6" stroke-linecap="round" opacity="${((t*3)%3)>=i?1:.18}"/>`).join('')});
 if(action==='purr')Object.assign(p,{eyes:'happy',mouth:'smile',head:s(t*PI*2)*8,ear:8,sq:1+s(t*PI*8)*.008,extra:[0,1,2].map(i=>{const q=(t/2+i/3)%1;return spark([[60+i*100+s(q*6)*10,90-q*66,1+q*.6]],'#ff6f8a',HEART);}).join('')});
 if(action==='sleep')Object.assign(p,{eyes:'shut',mouth:'smile',head:7,hat:10,y:2,sq:1+b*.035,tail:0,ear:6,extra:[0,1,2].map(i=>{const q=(t/2+i/3)%1;return `<text x="${238+q*46}" y="${92-q*78}" font-size="${20+q*24}" font-weight="700" fill="#4a7fc4" opacity="${1-q}" font-family="sans-serif">z</text>`;}).join('')});
 return kitten(p,uid);
}

let nextId = 0;
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Vẽ mèo sống động vào `box` cho tới khi `box` rời trang. `pose` trả về tên tư thế. Khoảng 15 hình mỗi giây, đủ mượt mà nhẹ máy. */
export function live(box, pose) {
  const uid = `sc${++nextId}`;
  let shown = '', last = 0;
  const tick = (now) => {
    if (!box.isConnected) return;
    requestAnimationFrame(tick);
    const action = pose(), still = calm();
    if (still ? action === shown : now - last < 66 && action === shown) return;
    if (!box.getClientRects().length) return;
    shown = action; last = now;
    box.innerHTML = draw(action, still ? 0.3 : now / 1000, uid);
  };
  box.innerHTML = draw(pose(), 0.3, uid);
  requestAnimationFrame(tick);
}
