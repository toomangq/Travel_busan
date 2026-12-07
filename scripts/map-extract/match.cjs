const t=require('./text.json')['1'];const idx=require('./index.json');const fs=require('fs');
const norm=s=>s.replace(/\(.*?\)/g,'').replace(/[\s·.,&()\-]/g,'').replace(/^\(주\)/,'').toLowerCase();
const map=t.filter(i=>i.x>285&&i.x<1890&&i.y>25&&i.y<1474&&/[가-힣A-Za-z]/.test(i.s)&&!/^K\d+$/.test(i.s));
// merge lines: items vertically adjacent with similar x
const colX=[270,540,810,1080,1350,1616,1884,2160];const rowY=r=>[30+(r-1)*240,30+r*240];
const cellOf=g=>{const c='ABCDEFG'.indexOf(g[0]);const r=+g[1];return {x0:colX[c],x1:colX[c+1],y0:rowY(r)[0],y1:rowY(r)[1]};};
const res=[];
for(const e of idx){
  const n=norm(e.name).replace(/^주/,'');
  const cells=(e.grid||'').split(',').filter(Boolean).map(cellOf);
  const inCell=i=>!cells.length||cells.some(c=>i.x>=c.x0-60&&i.x<=c.x1+60&&i.y>=c.y0-60&&i.y<=c.y1+60);
  let cands=map.filter(i=>{const s=norm(i.s);return s.length>=2&&(s===n||n.includes(s)&&s.length>=Math.min(4,n.length)||s.includes(n))&&inCell(i);});
  // also try 2-line merge
  if(!cands.length){for(const a of map){for(const b of map){if(a===b||Math.abs(b.y-a.y-a.h*1.2)>a.h*0.8||Math.abs(b.x+b.w/2-(a.x+a.w/2))>a.w)continue;const s=norm(a.s+b.s);if((s===n||s.includes(n)||n.includes(s)&&s.length>=4)&&inCell(a))cands.push({...a,s:a.s+'/'+b.s,merged:true});}}}
  cands.sort((a,b)=>Math.abs(norm(a.s).length-n.length)-Math.abs(norm(b.s).length-n.length));
  res.push({...e,match:cands.slice(0,3).map(c=>({s:c.s,x:c.x,y:c.y,w:c.w,h:c.h}))});
}
fs.writeFileSync('matches.json',JSON.stringify(res,null,1));
const miss=res.filter(r=>!r.match.length);const multi=res.filter(r=>r.match.length>1);
console.log('total',res.length,'matched',res.length-miss.length,'missing',miss.length);
console.log('MISSING:',miss.map(m=>m.name+'['+m.grid+']').join(', '));
console.log('MULTI:',multi.map(m=>m.name+' => '+m.match.map(c=>c.s+'@'+Math.round(c.x)+','+Math.round(c.y)).join(' | ')).join('\n'));
