import { PRODUCT_NAME } from '@matz/shared';
import ExcelJS from 'exceljs';

export type CellValue = string | number | null;

export interface ExportColumn {
  header: string;
  kind: ColumnKind;
}

type ColumnKind = 'text' | 'count' | 'hours' | 'percent';

/** How numbers are written: CSV text, and the matching Excel number format. */
const NUMBER_DECIMALS: Readonly<Record<Exclude<ColumnKind, 'text'>, number>> = {
  count: 0,
  hours: 2,
  percent: 1,
};

function excelFormat(decimals: number): string {
  return decimals === 0 ? '0' : `0.${'0'.repeat(decimals)}`;
}

/** A report laid out for download: one header row, then one row per record. */
export interface ExportTable {
  sheetName: string;
  columns: readonly ExportColumn[];
  rows: readonly CellValue[][];
}

export const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const CSV_CONTENT_TYPE = 'text/csv; charset=utf-8';

/** Lets Excel recognise a CSV as UTF-8, so names with accents open correctly. */
const UTF8_BOM = '\uFEFF';

const FORMULA_START = /^[=+\-@\t\r]/;

/**
 * D19: text that a spreadsheet would treat as a formula (=, +, -, @, tab or carriage return at
 * the start) gets a leading apostrophe, so opening an export can never run someone's input.
 */
export function escapeFormula(text: string): string {
  return FORMULA_START.test(text) ? `'${text}` : text;
}

function csvText(value: CellValue, kind: ColumnKind): string {
  if (value === null) return '';
  if (typeof value === 'number') return value.toFixed(kind === 'text' ? 0 : NUMBER_DECIMALS[kind]);
  return escapeFormula(value);
}

function excelValue(value: CellValue): CellValue {
  return typeof value === 'string' ? escapeFormula(value) : value;
}

function quoteCsv(text: string): string {
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** RFC 4180 CSV: CRLF line endings, and fields with commas, quotes or line breaks quoted. */
export function toCsv(table: ExportTable): Buffer {
  const lines = [
    table.columns.map((column) => quoteCsv(column.header)),
    ...table.rows.map((row) =>
      row.map((value, index) => quoteCsv(csvText(value, table.columns[index]?.kind ?? 'text'))),
    ),
  ];
  return Buffer.from(`${UTF8_BOM}${lines.map((line) => line.join(',')).join('\r\n')}\r\n`, 'utf8');
}

/** An Excel workbook with numbers stored as numbers, so they can be summed and charted. */
export async function toXlsx(table: ExportTable): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = PRODUCT_NAME;
  // Excel limits sheet names to 31 characters.
  const sheet = workbook.addWorksheet(table.sheetName.slice(0, 31), {
    views: [{ state: 'frozen', ySplit: 1 }],
  });
  sheet.columns = table.columns.map((column) => ({
    header: column.header,
    width: Math.max(12, column.header.length + 2),
    style: column.kind === 'text' ? {} : { numFmt: excelFormat(NUMBER_DECIMALS[column.kind]) },
  }));
  sheet.getRow(1).font = { bold: true };
  for (const row of table.rows) sheet.addRow(row.map(excelValue));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
