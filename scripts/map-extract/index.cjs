const t=require('./text.json')['1'];
const fs=require('fs');
const items=t.filter(i=>i.x>1890&&i.y>110&&i.y<1090);
// two columns: left names x~1910, grid x~2002-2012; right names x~2028, grid x~2129
const cols=[{nx:[1905,1920],gx:[1995,2020]},{nx:[2025,2035],gx:[2120,2140]}];
const out=[];
for(const c of cols){
  const heads=items.filter(i=>i.x>=c.nx[0]&&i.x<=c.nx[1]&&i.h>=6.9);
  const names=items.filter(i=>i.x>=c.nx[0]&&i.x<=c.nx[1]&&i.h<6&&i.h>5);
  const grids=items.filter(i=>i.x>=c.gx[0]&&i.x<=c.gx[1]);
  for(const n of names){
    const cat=heads.filter(h=>h.y<n.y).sort((a,b)=>b.y-a.y)[0];
    const g=grids.filter(g=>Math.abs(g.y-n.y)<3).sort((a,b)=>Math.abs(a.y-n.y)-Math.abs(b.y-n.y))[0];
    const m=n.s.match(/^(.*?)(\(([^)]*)\))?$/);
    out.push({cat:cat?cat.s:'?',name:m[1].trim(),phone:m[3]||null,grid:g?g.s.replace(/\s/g,''):null,iy:n.y});
  }
}
fs.writeFileSync('index.json',JSON.stringify(out,null,1));
console.log(out.length);
const byCat={};out.forEach(o=>(byCat[o.cat]=byCat[o.cat]||[]).push(o.name+'['+o.grid+']'));
for(const k in byCat)console.log(k,byCat[k].length,byCat[k].join(', '));
