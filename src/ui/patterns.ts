// 盤・駒に使う模様ライブラリ。SVG をその場で組み立てて data URI にする（画像ファイル不要・色は自由に指定できる）。
export type PatKey =
  | 'none' | 'wood' | 'check' | 'dot' | 'grid' | 'stripe' | 'seigaiha' | 'asanoha' | 'sakura' | 'star' | 'heart' | 'hex'
  | 'circuit' | 'argyle' | 'facet' | 'carbon' | 'paw' | 'maple' | 'snow' | 'kikko' | 'bubble' | 'uroko' | 'marble' | 'cloud';

const svg = (w: number, h: number, body: string): string =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}'>${body}</svg>`)}")`;

const flower = (c: string, c2: string, cx: number, cy: number, r: number): string =>
  [0, 72, 144, 216, 288].map((a) => `<circle cx='${cx}' cy='${cy - r}' r='${r * 0.78}' fill='${c}' transform='rotate(${a} ${cx} ${cy})'/>`).join('') +
  `<circle cx='${cx}' cy='${cy}' r='${r * 0.35}' fill='${c2}'/>`;

/** 模様1枚分の背景画像と、盤1辺に対する繰り返しの大きさ（%） */
export function pattern(key: PatKey, c1: string, c2: string): { image: string; size: number } | null {
  switch (key) {
    case 'seigaiha': return { size: 22.222, image: svg(40, 20, `<g fill='none' stroke='${c1}' stroke-width='1.1'>${[0, 20, 40].map((x) => `<path d='M${x - 18} 20a18 18 0 0 1 36 0M${x - 12} 20a12 12 0 0 1 24 0M${x - 6} 20a6 6 0 0 1 12 0'/>`).join('')}${[10, 30].map((x) => `<path d='M${x - 18} 10a18 18 0 0 1 36 0M${x - 12} 10a12 12 0 0 1 24 0M${x - 6} 10a6 6 0 0 1 12 0'/>`).join('')}</g>`) };
    case 'asanoha': return { size: 22.222, image: svg(40, 40, `<g stroke='${c1}' stroke-width='1' fill='none'><path d='M0 0L40 40M40 0L0 40M20 0V40M0 20H40M0 0H40V40H0Z'/><path d='M20 0L40 20L20 40L0 20Z' stroke='${c2}'/></g>`) };
    case 'sakura': return { size: 22.222, image: svg(44, 44, flower(c1, c2, 11, 12, 5.5) + flower(c1, c2, 33, 34, 4.5)) };
    case 'star': return { size: 22.222, image: svg(40, 40, `<g fill='${c1}'><path d='M10 5l1.8 4.2 4.4.4-3.3 3 1 4.4-3.9-2.3-3.9 2.3 1-4.4-3.3-3 4.4-.4z'/><path d='M30 24l1.4 3.2 3.4.3-2.6 2.3.8 3.4-3-1.8-3 1.8.8-3.4-2.6-2.3 3.4-.3z' fill='${c2}'/></g>`) };
    case 'heart': return { size: 22.222, image: svg(40, 40, `<g fill='${c1}'><path d='M10 9c-4-4-9 1-5 5l5 5 5-5c4-4-1-9-5-5z'/><path d='M30 27c-3-3-7 1-4 4l4 4 4-4c3-3-1-7-4-4z' fill='${c2}'/></g>`) };
    case 'hex': return { size: 22.222, image: svg(34.6, 40, `<g fill='none' stroke='${c1}' stroke-width='1'><path d='M17.3 0L34.6 10V30L17.3 40L0 30V10Z'/><path d='M17.3 0V-10M17.3 40V50M0 10L-8 5M34.6 10L42 5' stroke='${c2}'/></g>`) };
    case 'circuit': return { size: 22.222, image: svg(40, 40, `<g fill='none' stroke='${c1}' stroke-width='1'><path d='M0 10H14L20 16V30H40M20 0V8M32 0V22H40M6 40V28H14'/></g><g fill='${c2}'><circle cx='14' cy='10' r='2'/><circle cx='20' cy='30' r='2'/><circle cx='32' cy='22' r='2'/><circle cx='6' cy='28' r='2'/></g>`) };
    case 'argyle': return { size: 22.222, image: svg(40, 40, `<path d='M20 0L40 20L20 40L0 20Z' fill='${c1}'/><path d='M20 12L28 20L20 28L12 20Z' fill='${c2}'/>`) };
    case 'facet': return { size: 22.222, image: svg(40, 40, `<path d='M0 0L40 0L20 20Z' fill='${c1}'/><path d='M0 0L20 20L0 40Z' fill='${c2}'/><path d='M40 0L40 40L20 20Z' fill='${c2}' opacity='.6'/><path d='M0 40L20 20L40 40Z' fill='${c1}' opacity='.6'/>`) };
    case 'carbon': return { size: 5.555, image: svg(8, 8, `<rect width='4' height='4' fill='${c1}'/><rect x='4' y='4' width='4' height='4' fill='${c1}'/><rect x='4' width='4' height='4' fill='${c2}'/><rect y='4' width='4' height='4' fill='${c2}'/>`) };
    case 'paw': return { size: 22.222, image: svg(40, 40, `<g fill='${c1}'><ellipse cx='12' cy='14' rx='4.2' ry='3.6'/><circle cx='5.5' cy='8.5' r='1.9'/><circle cx='9.5' cy='5' r='1.9'/><circle cx='14.5' cy='5' r='1.9'/><circle cx='18.5' cy='8.5' r='1.9'/></g><g fill='${c2}'><ellipse cx='31' cy='33' rx='3.4' ry='3'/><circle cx='26' cy='28.8' r='1.5'/><circle cx='29.2' cy='26' r='1.5'/><circle cx='33' cy='26' r='1.5'/><circle cx='36' cy='28.8' r='1.5'/></g>`) };
    case 'maple': return { size: 22.222, image: svg(40, 40, `<g fill='${c1}'><path d='M12 4l2.6 5 4.6-1-2 4.6 4 2.4-5 1 .4 5.2-4.6-3.2-4.6 3.2.4-5.2-5-1 4-2.4-2-4.6 4.6 1z'/></g><g fill='${c2}' transform='translate(18 18) scale(.8)'><path d='M12 4l2.6 5 4.6-1-2 4.6 4 2.4-5 1 .4 5.2-4.6-3.2-4.6 3.2.4-5.2-5-1 4-2.4-2-4.6 4.6 1z'/></g>`) };
    case 'snow': return { size: 22.222, image: svg(40, 40, `<g stroke='${c1}' stroke-width='1.2' stroke-linecap='round'><path d='M10 4V16M4.8 7L15.2 13M4.8 13L15.2 7'/></g><g stroke='${c2}' stroke-width='1' stroke-linecap='round'><path d='M30 24V34M25.5 26.5L34.5 31.5M25.5 31.5L34.5 26.5'/></g>`) };
    case 'kikko': return { size: 22.222, image: svg(34.6, 40, `<g fill='none' stroke='${c1}' stroke-width='1.2'><path d='M17.3 0L34.6 10V30L17.3 40L0 30V10Z'/></g><path d='M17.3 10L26 15V25L17.3 30L8.6 25V15Z' fill='${c2}'/>`) };
    case 'bubble': return { size: 22.222, image: svg(40, 40, `<g fill='none' stroke='${c1}' stroke-width='1.2'><circle cx='10' cy='12' r='6'/><circle cx='28' cy='8' r='3'/><circle cx='30' cy='28' r='8'/></g><g fill='${c2}'><circle cx='8' cy='10' r='1.4'/><circle cx='27' cy='7' r='.9'/><circle cx='27' cy='25' r='1.8'/></g>`) };
    case 'uroko': return { size: 22.222, image: svg(40, 20, `<path d='M0 20L10 0L20 20Z M20 20L30 0L40 20Z' fill='${c1}'/><path d='M10 20L20 0L30 20Z' fill='${c2}'/>`) };
    case 'marble': return { size: 55.555, image: svg(100, 100, `<g fill='none' stroke='${c1}' stroke-width='.8'><path d='M0 20C20 10 30 40 55 30S80 10 100 25'/><path d='M0 70C25 60 35 90 60 75S85 55 100 68' stroke='${c2}'/><path d='M30 0C35 25 20 40 40 60S50 90 45 100'/></g>`) };
    case 'cloud': return { size: 22.222, image: svg(40, 20, `<g fill='none' stroke='${c1}' stroke-width='1.2'><path d='M4 14a5 5 0 0 1 9-3 6 6 0 0 1 11 1 4 4 0 0 1 8 2'/></g><g fill='none' stroke='${c2}' stroke-width='1'><path d='M22 6a3 3 0 0 1 5-2'/></g>`) };
    case 'stripe': return { size: 11.111, image: svg(10, 10, `<path d='M0 10L10 0' stroke='${c1}' stroke-width='2'/><path d='M-1 1L1 -1M9 11L11 9' stroke='${c1}' stroke-width='2'/>`) };
    case 'dot': return { size: 11.111, image: svg(10, 10, `<circle cx='5' cy='5' r='1.5' fill='${c1}'/>`) };
    case 'grid': return { size: 11.111, image: svg(10, 10, `<path d='M0 0H10M0 0V10' stroke='${c1}' stroke-width='.6' fill='none'/>`) };
    case 'check': return { size: 22.222, image: svg(20, 20, `<rect width='10' height='10' fill='${c1}'/><rect x='10' y='10' width='10' height='10' fill='${c1}'/>`) };
    default: return null;
  }
}

/** 盤の四隅の飾り（枠の色で描く）。none のときは null */
export type OrnKey = 'none' | 'bracket' | 'flower' | 'star' | 'dots' | 'circuit' | 'diamond';
export function ornament(key: OrnKey, c: string): string | null {
  const s = (b: string) => svg(100, 100, b);
  const corner = (inner: string) => { const g = `<g transform='scale(.62)'>${inner}</g>`; return `${g}<g transform='translate(100 0) scale(-1 1)'>${g}</g><g transform='translate(0 100) scale(1 -1)'>${g}</g><g transform='translate(100 100) scale(-1 -1)'>${g}</g>`; };
  switch (key) {
    case 'bracket': return s(corner(`<path d='M1.5 12V1.5H12M4 14V4H14' fill='none' stroke='${c}' stroke-width='.9'/>`));
    case 'diamond': return s(corner(`<path d='M2 2L6.5 2L2 6.5Z' fill='${c}'/><path d='M1.5 11V1.5H11' fill='none' stroke='${c}' stroke-width='.6'/>`));
    case 'flower': return s(corner(flower(c, 'none', 5.5, 5.5, 2.6)));
    case 'star': return s(corner(`<path d='M5 1.5l1 2.4 2.6.2-2 1.7.7 2.5L5 6.9 2.7 8.3l.7-2.5-2-1.7 2.6-.2z' fill='${c}'/>`));
    case 'dots': return s(corner(`<circle cx='4' cy='4' r='1.6' fill='${c}'/><circle cx='9' cy='4' r='.9' fill='${c}'/><circle cx='4' cy='9' r='.9' fill='${c}'/>`));
    case 'circuit': return s(corner(`<path d='M1 14V6L6 1H14' fill='none' stroke='${c}' stroke-width='.8'/><circle cx='6' cy='1' r='.9' fill='${c}'/>`));
    default: return null;
  }
}
