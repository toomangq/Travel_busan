const sharp=require('sharp');
function minmax(src,w,h,r,isMax){ // separable box min/max
  const tmp=Buffer.alloc(w*h), out=Buffer.alloc(w*h);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=isMax?0:255;for(let k=-r;k<=r;k++){const xx=Math.min(w-1,Math.max(0,x+k));const p=src[y*w+xx];v=isMax?Math.max(v,p):Math.min(v,p);}tmp[y*w+x]=v;}
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){let v=isMax?0:255;for(let k=-r;k<=r;k++){const yy=Math.min(h-1,Math.max(0,y+k));const p=tmp[yy*w+x];v=isMax?Math.max(v,p):Math.min(v,p);}out[y*w+x]=v;}
  return out;}
const open=(m,w,h,r)=>minmax(minmax(m,w,h,r,false),w,h,r,true);
const close=(m,w,h,r)=>minmax(minmax(m,w,h,r,true),w,h,r,false);
(async()=>{
const L=580,T=56,W=3200,H=2892,S=0.5; const w=W*S, h=H*S;
const {data}=await sharp('p1_big.png').extract({left:L,top:T,width:W,height:H}).resize(w,h).removeAlpha().raw().toBuffer({resolveWithObject:true});
let sea=Buffer.alloc(w*h), green=Buffer.alloc(w*h), fadedWater=Buffer.alloc(w*h);
for(let i=0;i<w*h;i++){const r=data[i*3],g=data[i*3+1],b=data[i*3+2];const bx=L+(i%w)/S; // 페이지(2x) x 좌표
  const by=T+Math.floor(i/w)/S;
  const faded=bx>1300&&bx<2100&&by<1150; // 부산 바깥(김해 쪽) 옅게 칠한 낙동강 상류 구간만
  sea[i]=(b-r>45 && b>180)?255:0; fadedWater[i]=(faded && b-r>=12 && b>=215 && g>=r && b>=g)?255:0; green[i]=(g-r>8 && g-b>8)?255:0;}
const fill=(boxes,v)=>{for(const [x0,y0,x1,y1] of boxes)for(let y=Math.max(0,Math.round((y0-T)*S));y<Math.min(h,Math.round((y1-T)*S));y++)for(let x=Math.max(0,Math.round((x0-L)*S));x<Math.min(w,Math.round((x1-L)*S));x++){sea[y*w+x]=v;fadedWater[y*w+x]=0;green[y*w+x]=0;}};
fill([[640,600,1392,1368],[640,370,1400,640],[640,100,1040,330],[1830,110,2200,360]],0);
fill([[3000,2108,3780,2948],[3420,1950,3780,2108]],255);
// 옅은 강은 도로·철도에 자주 끊기므로 더 강하게 이어 붙인 뒤 합침
fadedWater=close(fadedWater,w,h,14);
for(let i=0;i<w*h;i++) if(fadedWater[i]) sea[i]=255;
sea=open(close(sea,w,h,7),w,h,4);
// 동백섬·해운대 해변: 원본에서 이 구역만 연한 확대 박스로 덧칠돼 있고 동백섬 목이 좁아서, 위의 close(7)이 섬을 바다로 메움
// → 이 구역은 따로 분류: 파랑 = 바다, 따뜻한 색·초록빛 = 육지, 나머지(흰 글씨·도로, 글씨 테두리의 옅은 하늘색)는 가장 가까운 쪽을 따름.
//   그다음 아이콘 같은 작은 조각은 주변에 맞춰 지움
const DB=[2760,1620,3000,1860]; // 페이지(2x) 좌표 x0,y0,x1,y1 (왼쪽 광안대교 그림은 제외)
{ const x0=Math.round((DB[0]-L)*S),y0=Math.round((DB[1]-T)*S),x1=Math.round((DB[2]-L)*S),y1=Math.round((DB[3]-T)*S);
  const bw=x1-x0,bh=y1-y0,lab=new Uint8Array(bw*bh); // 1 바다, 2 육지, 0 미정(흰색)
  const q=[];
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++){const i=(y0+y)*w+(x0+x),r=data[i*3],g=data[i*3+1],b=data[i*3+2],k=y*bw+x;
    // 육지 = 분홍·베이지(r>b) 또는 초록빛(동백섬 g>b)
    lab[k]=(b-r>30&&b>150)?1:(r-b>=8||g-b>=8)?2:0; if(lab[k])q.push(k);}
  for(let h0=0;h0<q.length;h0++){const k=q[h0],x=k%bw,y=(k/bw)|0;
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=bw||yy>=bh)continue;const kk=yy*bw+xx;if(!lab[kk]){lab[kk]=lab[k];q.push(kk);}}}
  // 상자 가장자리에 닿지 않는 작은 조각(아이콘 등)은 뒤집음
  const seen=new Uint8Array(bw*bh);
  for(let k0=0;k0<bw*bh;k0++){if(seen[k0])continue;const v=lab[k0],comp=[k0];seen[k0]=1;let edge=false;
    for(let h1=0;h1<comp.length;h1++){const k=comp[h1],x=k%bw,y=(k/bw)|0;if(x===0||y===0||x===bw-1||y===bh-1)edge=true;
      for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const xx=x+dx,yy=y+dy;if(xx<0||yy<0||xx>=bw||yy>=bh)continue;const kk=yy*bw+xx;if(!seen[kk]&&lab[kk]===v){seen[kk]=1;comp.push(kk);}}}
    if(!edge&&comp.length<120)for(const k of comp)lab[k]=3-v;}
  for(let y=0;y<bh;y++)for(let x=0;x<bw;x++)sea[(y0+y)*w+(x0+x)]=lab[y*bw+x]===1?255:0;
}
// 수영강·온천천: 원본에서 강이 가늘고 도로·글씨에 가려 조각난 물웅덩이(가짜 호수)로만 잡힘 → 육지로 채우고,
// 강줄기는 src/data/busanRivers.ts 에서 따로 그림. 페이지(2x) 좌표 x0,y0,x1,y1 (회동수원지와 수영만은 제외)
const NO_WATER=[[2270,1256,2470,1400],[2520,1336,2680,1556]];
for(const [X0,Y0,X1,Y1] of NO_WATER)for(let y=Math.max(0,Math.round((Y0-T)*S));y<Math.min(h,Math.round((Y1-T)*S));y++)for(let x=Math.max(0,Math.round((X0-L)*S));x<Math.min(w,Math.round((X1-L)*S));x++)sea[y*w+x]=0;
const opt={raw:{width:w,height:h,channels:1}};
await sharp(sea,opt).blur(5).threshold(128).png().toFile('mask_sea.png');
await sharp(green,opt).blur(6).threshold(120).png().toFile('mask_green.png');
await sharp('mask_sea.png').resize(800).toFile('mask_sea_s.png');
await sharp('mask_green.png').resize(800).toFile('mask_green_s.png');
console.log(w,h);
})();
