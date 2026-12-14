import { describe, expect, it } from 'vitest';
import { letterSpacingToCss, lineHeightToCss, styleKey, textStylesToCssVars } from './textStyleTokens.mjs';

describe('textStyleTokens', () => {
  it('스타일 이름을 카멜케이스 키로 바꾼다', () => {
    expect(styleKey('Body/M')).toBe('BodyM');
    expect(styleKey('Headline/XS')).toBe('HeadlineXS');
  });

  it('행간 %를 단위 없는 배수로 바꾸고 Figma 부동소수 오차를 정리한다', () => {
    expect(lineHeightToCss({ unit: 'PERCENT', value: 160.0000023841858 })).toBe('1.6');
    expect(lineHeightToCss({ unit: 'PERCENT', value: 129.99999523162842 })).toBe('1.3');
    expect(lineHeightToCss({ unit: 'AUTO' })).toBe('normal');
    expect(lineHeightToCss({ unit: 'PIXELS', value: 24 })).toBe('24px');
  });

  it('자간 %를 em으로 바꾼다', () => {
    expect(letterSpacingToCss({ unit: 'PERCENT', value: 0 })).toBe('0em');
    expect(letterSpacingToCss({ unit: 'PERCENT', value: -2 })).toBe('-0.02em');
    expect(letterSpacingToCss({ unit: 'PIXELS', value: 1 })).toBe('1px');
  });

  it('CSS 변수 줄을 이름순으로 만든다', () => {
    const lines = textStylesToCssVars([
      { name: 'Label/M', lineHeight: { unit: 'PERCENT', value: 120 }, letterSpacing: { unit: 'PERCENT', value: 0 } },
      { name: 'Body/M', lineHeight: { unit: 'PERCENT', value: 160 }, letterSpacing: { unit: 'PERCENT', value: 0 } },
    ]);
    expect(lines).toEqual([
      '  --typographyLineHeightBodyM: 1.6;',
      '  --typographyLetterSpacingBodyM: 0em;',
      '  --typographyLineHeightLabelM: 1.2;',
      '  --typographyLetterSpacingLabelM: 0em;',
    ]);
  });
});
