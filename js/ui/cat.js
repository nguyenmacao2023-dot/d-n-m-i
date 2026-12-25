// Mèo Sen: hình vẽ riêng bằng SVG, mọi cử động lặp sau 2 giây. Không tải ảnh, không thư viện.
// Tư thế: idle, wave, walk, jump, carry, think, talk, purr, sleep.
function kitten(c,p,u){
 const P={eyes:'open',mouth:'open',y:0,sq:1,tilt:0,head:0,ear:0,tail:0,l:0,r:0,fl:0,fr:0,bell:0,extra:'',...p};
 const g=(n)=>`url(#${u}${n})`;
 const fade=(n,col)=>`<radialGradient id="${u}${n}"><stop offset=".35" stop-color="${col}"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></radialGradient>`;
 const rg=(n,a,b,d,cx=42,cy=30)=>`<radialGradient id="${u}${n}" cx="${cx}%" cy="${cy}%" r="78%"><stop offset="0" stop-color="${a}"/><stop offset=".62" stop-color="${b}"/><stop offset="1" stop-color="${d}"/></radialGradient>`;
 const el=(x,y,rx,ry,f,o='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" ${o}/>`;
 const pa=(d,f,o='')=>`<path d="${d}" fill="${f}" ${o}/>`;
 const ln=(d,s,w,o='')=>`<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" ${o}/>`;
 const O=`stroke="${c.line}" stroke-width="2" stroke-linejoin="round"`;
 const HEAD='M160 62C104 62 62 92 52 140C50 152 44 160 34 170C44 171 48 173 50 175C44 181 41 186 40 192C50 191 56 192 60 194C78 222 116 232 160 232S242 222 260 194C264 192 270 191 280 192C279 186 276 181 270 175C272 173 276 171 286 170C276 160 270 152 268 140C258 92 216 62 160 62Z';
 const ear=(f)=>{const s=`<g ${f?'transform="translate(320 0) scale(-1 1)"':''}>`;return s+`<g transform="rotate(${-P.ear} 100 120)">`+pa('M58 138C50 98 56 52 76 40C86 34 118 56 140 74Z',g('f'),O)+pa('M70 112C66 88 70 62 80 56C90 56 108 68 120 80Q96 88 70 112Z',g('p'))+ln('M78 96q6-10 18-14M76 108q10-10 24-12','#fff',3,'opacity=".8"')+'</g></g>';};
 const eye=(x)=>P.eyes==='happy'?ln(`M${x-22} 168Q${x} 134 ${x+22} 168`,'#3a1f16',8):P.eyes==='shut'?ln(`M${x-22} 156Q${x} 182 ${x+22} 156`,'#3a1f16',7):el(x,160,25,28,'#3a1f16')+el(x,161,22.5,25.5,g('i'))+el(x,159,13,16,'#140a08')
   +el(x+8,147,9,10,'#fff')+el(x-9,173,4.6,4.6,'#fff')+el(x+12,171,2.3,2.3,'#fff','opacity=".85"')
   +ln(`M${x-9} 182q9 4 18 0`,'#fff',2.4,'opacity=".45"')
   +ln(`M${x-27} 150C${x-18} 128 ${x+18} 128 ${x+27} 150`,'#3a1f16',5.5)+ln(x<160?`M${x-25} 146l-9-6`:`M${x+25} 146l9-6`,'#3a1f16',4);
 const paw=(x,y)=>el(x,y,25,19,g('w'),O)+ln(`M${x-8} ${y+6}q-2 7 1 11M${x+8} ${y+6}q2 7-1 11`,c.line,2);
 // chân trước: up = 0 đặt dưới đất, up = 1 giơ cao bên má (kèm đệm hồng)
 const arm=(x,side,up,dy)=>{const px=x+side*up*78,py=284-up*72+dy;return up<.05?paw(x,py):ln(`M${x} 250Q${x+side*up*50} ${262-up*20} ${px} ${py}`,c.line,30)+ln(`M${x} 250Q${x+side*up*50} ${262-up*20} ${px} ${py}`,c.f2,26)+el(px,py,23,22,g('w'),O)+(up>.6?el(px,py+5,10,8,'#ff9fb2')+[-11,0,11].map((d,i)=>el(px+d,py-9-(i===1?3:0),4.6,4.6,'#ff9fb2')).join(''):'');};
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><defs>${rg('f',c.f1,c.f2,c.f3)}${rg('w','#ffffff','#fffaf3',c.wd||'#f3dfc8')}${rg('p','#ffd9de','#ffacbb','#ff91a6',50,60)}${rg('i',...c.iris,50,88)}
 ${fade('bl','#ff6f8a')}${fade('hi','#ffffff')}${fade('sd','#5a3a20')}
 <clipPath id="${u}h"><path d="${HEAD}"/></clipPath></defs>
 ${el(160,298,96,13,g('sd'),'opacity=".28"')}
 <g transform="translate(0 ${P.y}) rotate(${P.tilt} 160 280) translate(160 298) scale(${2-P.sq} ${P.sq}) translate(-160 -298)">
 <g transform="rotate(${P.tail} 200 272)">${ln('M200 272C262 290 292 240 262 214',c.line,34)}${ln('M200 272C262 290 292 240 262 214',c.tail,30)}${ln('M268 236C272 228 270 220 262 214',c.tip,30)}</g>
 ${pa('M118 210C96 238 90 276 108 288C130 300 190 300 212 288C230 276 224 238 202 210Z',g('f'),O)}
 ${el(160,258,34,36,g('w'))}
 ${P.l<.05?arm(132,-1,0,P.fl):''}${P.r<.05?arm(188,1,0,P.fr):''}
 ${el(160,230,66,12,c.f3,'opacity=".35"')}
 <g transform="rotate(${P.head} 160 225)">
 ${ear(0)}${ear(1)}
 ${pa(HEAD,g('f'),O)}
 <g clip-path="url(#${u}h)">${c.marks||''}
  ${pa('M160 150C152 172 130 168 108 176C78 186 66 204 74 222C100 244 220 244 246 222C254 204 242 186 212 176C190 168 168 172 160 150Z',g('w'),`opacity="${c.muzzle??1}"`)}
  ${el(160,240,110,18,c.f3,'opacity=".22"')}
  ${el(118,92,46,22,g('hi'),'opacity=".6" transform="rotate(-24 118 92)"')}
 </g>
 ${eye(108)}${eye(212)}
 ${el(76,196,25,15,g('bl'),'opacity=".75"')}${el(244,196,25,15,g('bl'),'opacity=".75"')}
 ${ln('M68 192l-6 8M78 192l-6 8M88 192l-6 8M244 192l-6 8M254 192l-6 8M234 192l-6 8','#ff6f8a',2,'opacity=".5"')}
 ${pa('M151 183Q160 179 169 183Q167 191 160 193Q153 191 151 183Z','#f27d93')}${el(157,184,3,1.6,'#fff','opacity=".8"')}
 ${P.mouth==='open'?pa('M150 201Q160 204 170 201Q168 216 160 216T150 201Z','#a8324e')+el(160,211,6,4,'#ff8fa3'):P.mouth==='o'?el(160,209,8,9,'#a8324e'):''}
 ${ln('M160 193v4M160 197Q153 207 143 200M160 197Q167 207 177 200','#7a3f2c',3)}
 ${ln('M50 180q-16-3-28-1M54 193q-14 1-24 7M270 180q16-3 28-1M266 193q14 1 24 7',c.line,1.6,'opacity=".6"')}
 ${ln('M150 66q-2-14 6-22q0 12 6 16q4-12 14-14q-10 10-8 22',c.f3,4)}
 </g>
 ${ln('M108 233q52 20 104 0','#e8506a',10)}<g transform="rotate(${P.bell} 160 240)">${el(160,252,14,13,'#ffc93c','stroke="#b97d0a" stroke-width="2"')}${el(155,247,4.5,3.5,'#fff6c8')}${ln('M150 253h20M160 254v8','#b97d0a',2)}</g>
 ${P.l>=.05?arm(132,-1,P.l,0):''}${P.r>=.05?arm(188,1,P.r,0):''}
 </g>${P.extra}</svg>`;
}
const stripes=(col)=>`<g fill="${col}" opacity=".85"><path d="M160 62q-9 24-2 42q10-16 2-42ZM128 68q-2 22 10 34q4-18-10-34ZM192 68q2 22-10 34q-4-18 10-34ZM44 150q22-4 36 8q-22 4-36-8ZM276 150q-22-4-36 8q22 4 36-8Z"/></g>`;
const CAM={f1:'#ffe3b8',f2:'#ffc274',f3:'#ee9c4a',line:'#b86a35',tail:'#ffb866',tip:'#fff6ea',iris:['#e9b25a','#8a4a1c','#4a230f'],marks:stripes('#f0943c')};
/** Hình mèo ở tư thế `action` tại giây thứ `t`; `uid` để hai con mèo trên cùng trang không trùng tên dải màu. */
export function draw(action,t,uid='sc'){
 const s=Math.sin,PI=Math.PI,b=s(t*PI),p={sq:1+b*.016,head:b*1.6,tail:s(t*PI)*9,bell:s(t*PI*2)*5,mouth:'smile'};
 if((t%2)>1.55&&(t%2)<1.72)p.eyes='shut'; if((t%2)>.5&&(t%2)<.7)p.ear=7;
 const spark=(list,col,d)=>list.map(([x,y,k])=>`<path transform="translate(${x} ${y}) scale(${k})" d="${d}" fill="${col}"/>`).join('');
 const HEART='M0 8C-14-2-12-14-4-12Q0-11 0-6Q0-11 4-12C12-14 14-2 0 8Z',STAR='M0-12L3-3 12 0 3 3 0 12-3 3-12 0-3-3Z';
 if(action==='wave')Object.assign(p,{r:1,eyes:'happy',mouth:'open',head:6+s(t*PI*4)*2,tail:s(t*PI*3)*14});
 if(action==='walk'){const k=s(t*PI*3);Object.assign(p,{y:-Math.abs(k)*12,tilt:k*6,fl:-Math.max(0,k)*16,fr:-Math.max(0,-k)*16,tail:k*16,bell:k*16});}
 if(action==='jump'){const h=Math.max(0,s(t*PI*2));Object.assign(p,{y:-h*30,sq:1+h*.05,l:h*.8,r:h*.8,eyes:'happy',mouth:'open',extra:spark([[34,90,1.1],[290,110,1.4],[56,240,.8],[284,250,.9]],'#ffc93c',STAR)});}
 if(action==='carry')Object.assign(p,{y:-16+s(t*PI*2)*3,tilt:s(t*PI*2)*8,l:.45,r:.45,fl:10,fr:10,eyes:'open',mouth:'o',tail:s(t*PI*3)*20,ear:6});
 if(action==='think')Object.assign(p,{head:-9+b*2,mouth:'smile',r:.0,extra:[0,1,2].map(i=>`<circle cx="${262+i*19}" cy="${66-i*16}" r="${6+i*2.5}" fill="#1f9d6c" opacity="${((t*2.4)%3.6)>i?1:.2}"/>`).join('')});
 if(action==='talk')Object.assign(p,{mouth:s(t*PI*7)>-.1?'open':'smile',head:s(t*PI*2)*3.5,extra:[0,1,2].map(i=>`<path d="M${284+i*12} ${168-i*10}q${12+i*3} ${18+i*10} 0 ${36+i*20}" fill="none" stroke="#1f9d6c" stroke-width="6" stroke-linecap="round" opacity="${((t*3)%3)>=i?1:.18}"/>`).join('')});
 if(action==='purr')Object.assign(p,{eyes:'happy',mouth:'smile',head:s(t*PI*2)*8,ear:8,sq:1+s(t*PI*8)*.008,extra:[0,1,2].map(i=>{const q=(t/2+i/3)%1;return spark([[60+i*100+s(q*6)*10,90-q*66,1+q*.6]],'#ff6f8a',HEART);}).join('')});
 if(action==='sleep')Object.assign(p,{eyes:'shut',mouth:'smile',head:9,y:2,sq:1+b*.035,tail:0,ear:6,extra:[0,1,2].map(i=>{const q=(t/2+i/3)%1;return `<text x="${238+q*46}" y="${92-q*78}" font-size="${20+q*24}" font-weight="700" fill="#4a7fc4" opacity="${1-q}" font-family="sans-serif">z</text>`;}).join('')});
 return kitten(CAM,p,uid);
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
