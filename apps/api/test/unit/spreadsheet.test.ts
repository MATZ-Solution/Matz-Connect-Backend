import { describe, expect, it } from 'vitest';
import { escapeFormula } from '../../src/modules/reports/export/spreadsheet.js';

describe('escapeFormula (D19, TL05, ADM03)', () => {
  it.each([
    ['=', '=SUM(A1:A9)'],
    ['+', '+CMD|calc'],
    ['-', '-2+3'],
    ['@', '@SUM(A1)'],
    ['a tab', '\tlooks blank'],
    ['a carriage return', '\rlooks blank'],
  ])('prefixes an apostrophe to text starting with %s', (_start, text) => {
    expect(escapeFormula(text)).toBe(`'${text}`);
  });

  it('leaves ordinary text alone, including those characters later in the text', () => {
    expect(escapeFormula('Stand-up + review = done @ 10')).toBe('Stand-up + review = done @ 10');
    expect(escapeFormula('')).toBe('');
  });
});
