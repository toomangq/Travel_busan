const T=require('./text.json');const p1=T['1'],p2=T['2'];const res=require('./matches.json');const fs=require('fs');
const norm=s=>s.replace(/\(.*?\)/g,'').replace(/[\s·.,&()\-]/g,'').toLowerCase();
const inSubway=i=>i.x>1490&&i.y>1040;
const M1=p1.filter(i=>i.x>285&&i.x<1890&&i.y>25&&i.y<1474&&!inSubway(i));
const find1=(s,near)=>{const c=M1.filter(i=>i.s===s);if(!c.length)throw new Error('p1 missing '+s);if(near)c.sort((a,b)=>Math.hypot(a.x-near[0],a.y-near[1])-Math.hypot(b.x-near[0],b.y-near[1]));return c[0];};
const anchor=i=>({x:i.x-3,y:i.y-i.h*0.4}); // label start ≈ marker
// ---- panel transforms with local residual correction
const fit=ps=>{const m=ps.length;let ax=0,ay=0,bx=0,by=0;ps.forEach(([a,b])=>{ax+=a.x;ay+=a.y;bx+=b.x;by+=b.y});ax/=m;ay/=m;bx/=m;by/=m;
  let nr=0,ni=0,d=0;ps.forEach(([a,b])=>{const u=a.x-ax,v=a.y-ay,p=b.x-bx,q=b.y-by;nr+=u*p+v*q;ni+=u*q-v*p;d+=u*u+v*v});const cr=nr/d,ci=ni/d;
  return {cr,ci,tx:bx-(cr*ax-ci*ay),ty:by-(ci*ax+cr*ay)};};
const ap=(f,a)=>({x:f.cr*a.x-f.ci*a.y+f.tx,y:f.ci*a.x+f.cr*a.y+f.ty});
const p2find=(s,box)=>{const c=p2.filter(i=>i.s===s&&i.x>=box[0]&&i.x<=box[2]&&i.y>=box[1]&&i.y<=box[3]);if(!c.length)throw new Error('p2 missing '+s);return c[0];};
const panels={
 해운대:{box:[0,0,535,475],pairs:[['해운대해수욕장','해운대해수욕장'],['벡스코','벡스코'],['부산시립미술관','부산시립미술관'],['영화의 전당','영화의 전당'],['씨라이프 부산아쿠아리움','씨라이프부산아쿠아리움'],['누리마루 APEC하우스','누리마루APEC하우스'],['엑스더스카이','엑스더스카이'],['해리단길','해리단길'],['신세계백화점','신세계백화점'],['청사포 다릿돌전망대','청사포다릿돌전망대'],['해운대 블루라인파크','해운대 블루라인 파크']]},
 광안:{box:[540,0,1072,475],pairs:[['광안대교(다이아몬드 브릿지)','광안대교'],['광안리해수욕장','광안리해수욕장'],['민락수변공원','민락수변공원'],['빵천동','빵천동']]},
 남포동:{box:[1076,0,1608,475],pairs:[['용두산공원','용두산공원'],['자갈치시장','자갈치시장'],['BIFF광장','BIFF광장'],['국제시장','국제시장'],['부산근현대역사관','부산근현대역사관'],['영도대교','영도대교']],h:[8,9.5]},
 서면:{box:[1612,0,2154,475],pairs:[['롯데백화점','롯데백화점',[1021,874]],['서면메디컬스트리트','서면메디컬 스트리트'],['전포카페거리','전포카페거리'],['부산콘서트홀','부산콘서트홀']]},
 오시리아:{box:[0,485,268,960],pairs:[['오시리아관광단지','오시리아관광단지'],['해동용궁사','해동용궁사'],['스카이라인루지','스카이라인루지'],['오랑대','오랑대'],['국립부산과학관','국립부산과학관']]},
};
for(const [k,P] of Object.entries(panels)){
  const h=P.h||[0,99];
  P.ps=P.pairs.map(([a,b,near])=>{const A=p2.filter(i=>i.s.replace(/\s/g,'')===a.replace(/\s/g,'')&&i.x>=P.box[0]&&i.x<=P.box[2]&&i.y>=P.box[1]&&i.y<=P.box[3]&&i.h>=h[0]&&i.h<=h[1])[0];if(!A)throw new Error(k+' p2 '+a);return [A,find1(b,near)];});
  P.f=fit(P.ps);P.res=P.ps.map(([a,b])=>{const q=ap(P.f,a);return {q,dx:b.x-q.x,dy:b.y-q.y}});
  P.map=a=>{const q=ap(P.f,a);let wx=0,wy=0,ws=0;for(const r of P.res){const d=Math.hypot(r.q.x-q.x,r.q.y-q.y)+5;const w=1/(d*d);wx+=w*r.dx;wy+=w*r.dy;ws+=w;}return {x:q.x+wx/ws,y:q.y+wy/ws};};
  console.log(k,'scale',Math.hypot(P.f.cr,P.f.ci).toFixed(3),'rot',(Math.atan2(P.f.ci,P.f.cr)*180/Math.PI).toFixed(1),'resid',P.res.map(r=>Math.hypot(r.dx,r.dy).toFixed(0)).join(','));
}
const fromPanel=(k,s,h)=>{const P=panels[k];const hh=h||P.h||[0,99];const a=p2.filter(i=>i.s===s&&i.x>=P.box[0]&&i.x<=P.box[2]&&i.y>=P.box[1]&&i.y<=P.box[3]&&i.h>=hh[0]&&i.h<=hh[1])[0];if(!a)throw new Error('panel '+k+' '+s);const q=P.map(a);return {x:q.x-3,y:q.y-3,src:'panel:'+k};};
const at1=(s,near,dx=0,dy=0)=>{const a=anchor(find1(s,near));return {x:a.x+dx,y:a.y+dy,src:'p1:'+s};};
// ---- overrides (name -> location)
const O={
 'APEC 나루공원':{...at1('영화의 전당'),x:at1('영화의 전당').x+6,y:at1('영화의 전당').y+22,src:'approx:영화의전당 남쪽 수영강변'},
 '금강식물원':{...at1('금강공원 케이블카',null,-6,-8),src:'approx:금강공원 옆'},
 '40계단 문화관광테마거리':fromPanel('남포동','40계단 문화관광'),
 'BIFF거리':at1('BIFF광장'),
 '달맞이길':at1('달맞이 고개'),
 '동백섬':{...at1('누리마루APEC하우스',null,4,10),src:'approx:누리마루(동백섬 내)'},
 '바다빛미술관':fromPanel('광안','바다 빛 미술관'),
 '장림포구':at1('부네치아(장림포구)'),
 '브릭캠퍼스 부산':at1('(브릭캠퍼스)'),
 'KT&G 상상마당 부산':fromPanel('서면','KT&G 상상마당 부산',[8.5,9.5]),
 '밀락더마켓':fromPanel('광안','밀락더마켓'),
 '삼정타워':{...at1('서면메디컬 스트리트',null,10,-10),src:'approx:서면 중심'},
 '망미단길':{...at1('수영사적공원',null,-14,-12),src:'approx:수영사적공원 인근 망미동'},
 '전포공구길':fromPanel('서면','전포공구길',[8.5,9.5]),
 '봉산마을 마실길':{...at1('봉래산',null,-20,-10),src:'approx:봉래산 북서쪽'},
 '다대 바다누리길':{...at1('다대응봉봉수대',null,10,40),src:'approx:다대포 해안'},
 '롯데백화점 광복점':fromPanel('남포동','롯데백화점'),
 '롯데 프리미엄 아울렛':at1('롯데몰 동부산점'),
 '해운대시장':fromPanel('해운대','해운대 먹거리골목'),
 '부전시장':{...at1('부전마켓타운'),src:'p1:부전마켓타운'},
 '부평깡통야시장':fromPanel('남포동','부평깡통야시장'),
 '동래시장':{...at1('복천박물관',null,-14,8),src:'approx:복천박물관 남쪽'},
 '해운대문화회관':fromPanel('해운대','해운대문화회관'),
 'CGV DRIVE IN 영도':at1('태종대자동차 극장'),
 '부산영화촬영스튜디오':fromPanel('해운대','부산영화촬영스튜디오'),
 '백산기념관':fromPanel('남포동','백산기념관'),
 '부산커피박물관':{...at1('롯데호텔 부산',null,-6,10),src:'approx:서면'},
 'UN평화기념관':at1('유엔평화기념관'),
 '수산과학관':{...at1('오랑대',null,-6,-16),src:'approx:기장 시랑리(오랑대 북쪽)'},
 '부산광복기념관':{...at1('용두산공원',null,8,-8),src:'approx:용두산공원 내'},
 '민주항쟁기념관':{...at1('부산민주공원',null,6,8),src:'approx:민주공원 내'},
 '장안사':{...at1('장안'),src:'approx:장안읍'},
 '복천사':{...at1('봉래산',null,-30,15),src:'approx:봉래산 서쪽'},
 '농심 호텔':at1('호텔 농심'),
 '파라다이스 호텔 부산':fromPanel('해운대','파라다이스'),
 '신라스테이 해운대':fromPanel('해운대','신라스테이 해운대'),
 '신세계면세점 부산점':{...at1('신세계백화점',null,0,8),src:'approx:신세계 센텀시티 내'},
 '롯데면세점 부산점':{...at1('롯데호텔 부산',null,0,8),src:'approx:롯데호텔 부산 내'},
 '부산면세점 용두산점':fromPanel('남포동','부산면세점'),
 // fixes for wrong auto picks
 '롯데백화점 센텀시티점':fromPanel('해운대','롯데백화점'),
 '그랜드조선 부산':fromPanel('해운대','그랜드조선'),
 '웨스틴 조선 부산':fromPanel('해운대','웨스틴 조선 부산'),
 '롯데백화점 부산본점':at1('롯데백화점',[1021,874]),
 '롯데백화점 동래점':at1('롯데백화점',[1097,605]),
 '가덕도':null,
};
const out=[];const report=[];
for(const r of res){
  let loc;
  if(r.name in O){loc=O[r.name];}
  else if(r.match.length){const m=r.match.find(m=>!inSubway(m));if(m){const a=anchor(m);loc={x:a.x,y:a.y,src:'p1:'+m.s};}}
  if(!loc){report.push('NO LOC: '+r.name);continue;}
  out.push({...r,match:undefined,x:Math.round((loc.x-290)*10)/10,y:Math.round((loc.y-28)*10)/10,src:loc.src});
}
fs.writeFileSync('attractions.json',JSON.stringify(out,null,1));
console.log(out.length,'located');console.log(report.join('\n'));
const oob=out.filter(o=>o.x<0||o.x>1600||o.y<0||o.y>1446);console.log('OOB',oob.map(o=>o.name+o.x+','+o.y));
// districts
const D=p1.filter(i=>/(구|군)$/.test(i.s.trim())&&i.h>=16&&i.x>285&&i.x<1890).map(i=>({name:i.s.trim(),x:Math.round(i.x+i.w/2-290),y:Math.round(i.y-i.h/2-28)}));
fs.writeFileSync('districts.json',JSON.stringify(D));console.log(D.length,'districts');
