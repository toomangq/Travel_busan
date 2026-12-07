const potrace=require('potrace'); const fs=require('fs'); const sharp=require('sharp');
const tr=(file,opts)=>new Promise((res,rej)=>potrace.trace(file,opts,(e,svg)=>e?rej(e):res(svg)));
(async()=>{
  // invert sea mask -> land is black for potrace
  await sharp('mask_sea.png').negate().toFile('land.png');
  const land=await tr('mask_sea.png',{turdSize:1200,alphaMax:1.25,optTolerance:0.6,threshold:128,blackOnWhite:true});
  const green=await tr('mask_green.png',{turdSize:250,alphaMax:1.3,optTolerance:0.8,threshold:128,blackOnWhite:false});
  const d=s=>s.match(/ d="([^"]+)"/)[1];
  fs.writeFileSync('paths.json',JSON.stringify({land:d(land),green:d(green)}));
  console.log(d(land).length,d(green).length);
})();
