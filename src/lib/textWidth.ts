/** 글자 폭 대략 계산(px): 한글·한자·가나·전각 기호 1em, 띄어쓰기·가운뎃점 0.35em, 영문·숫자 0.6em */
export function textWidth(str: string, px: number) {
  let w = 0;
  for (const ch of str) w += /[\u1100-\u11ff\u3000-\u30ff\u3400-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch) ? px : ch === " " || ch === "·" ? px * 0.35 : px * 0.6;
  return w;
}
