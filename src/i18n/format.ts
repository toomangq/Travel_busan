export type Params = Record<string, string | number>;

/** {n} 자리에 값 넣기. {n|place|places} 는 n 이 1이면 앞말, 아니면 뒷말 */
export function format(text: string, params: Params = {}) {
  return text
    .replace(/\{(\w+)\|([^|{}]*)\|([^{}]*)\}/g, (_, k, one, many) => (Number(params[k]) === 1 ? one : many))
    .replace(/\{(\w+)\}/g, (all, k) => (k in params ? String(params[k]) : all));
}
