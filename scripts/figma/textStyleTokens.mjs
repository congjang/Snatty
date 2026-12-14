/**
 * Figma 텍스트 스타일의 행간·자간(%) → CSS 토큰.
 * Figma 변수는 행간·자간에 %를 지원하지 않아(변수는 px로만 적용) 이 두 값만 텍스트 스타일에서 읽는다.
 * - 행간 %: 글자 크기 기준 → CSS 단위 없는 배수 (160% → 1.6)
 * - 자간 %: 글자 크기 기준 → CSS em (5% → 0.05em)
 * 이름: "Body/M" → --typographyLineHeightBodyM, --typographyLetterSpacingBodyM
 */

const round = (n) => Math.round(n * 1000) / 1000;

/** @param {string} name Figma 텍스트 스타일 이름 (예: "Body/M") */
export function styleKey(name) {
  return name
    .split('/')
    .map((part) => part.trim().replace(/\s+/g, ''))
    .join('');
}

/** @param {{unit: string, value?: number}} lh */
export function lineHeightToCss(lh) {
  if (!lh || lh.unit === 'AUTO') return 'normal';
  if (lh.unit === 'PERCENT') return String(round(lh.value / 100));
  if (lh.unit === 'PIXELS') return `${round(lh.value)}px`;
  throw new Error(`지원하지 않는 행간 단위: ${lh.unit}`);
}

/** @param {{unit: string, value: number}} ls */
export function letterSpacingToCss(ls) {
  if (!ls) return '0em';
  if (ls.unit === 'PERCENT') return `${round(ls.value / 100)}em`;
  if (ls.unit === 'PIXELS') return `${round(ls.value)}px`;
  throw new Error(`지원하지 않는 자간 단위: ${ls.unit}`);
}

/**
 * @param {{name: string, lineHeight: {unit: string, value?: number}, letterSpacing: {unit: string, value: number}}[]} styles
 * @returns {string[]} `  --typographyLineHeightBodyM: 1.6;` 형식의 줄 (이름순)
 */
export function textStylesToCssVars(styles) {
  const lines = [];
  for (const s of [...styles].sort((a, b) => styleKey(a.name).localeCompare(styleKey(b.name)))) {
    const key = styleKey(s.name);
    lines.push(`  --typographyLineHeight${key}: ${lineHeightToCss(s.lineHeight)};`);
    lines.push(`  --typographyLetterSpacing${key}: ${letterSpacingToCss(s.letterSpacing)};`);
  }
  return lines;
}
