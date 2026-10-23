import { PRODUCT_NAME } from '@matz/shared';
import ExcelJS from 'exceljs';
import { Readable, type Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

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

/**
 * A report laid out for download: one header row, then one row per record. Rows may arrive one
 * at a time, for example from a database cursor, so a file of any size streams in flat memory
 * (NFR03: five years of entries).
 */
export interface ExportTable {
  sheetName: string;
  columns: readonly ExportColumn[];
  rows: Iterable<readonly CellValue[]> | AsyncIterable<readonly CellValue[]>;
}

export const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
export const CSV_CONTENT_TYPE = 'text/csv; charset=utf-8';

/** Lets Excel recognise a CSV as UTF-8, so names with accents open correctly. */
const UTF8_BOM = '﻿';
/** CSV rows are sent in batches: far fewer writes than one per row, still small in memory. */
const CSV_ROWS_PER_CHUNK = 500;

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

async function* csvChunks(table: ExportTable): AsyncGenerator<string> {
  const line = (cells: readonly string[]) => `${cells.join(',')}\r\n`;
  yield UTF8_BOM + line(table.columns.map((column) => quoteCsv(column.header)));

  let chunk = '';
  let rows = 0;
  for await (const row of table.rows) {
    chunk += line(
      row.map((value, index) => quoteCsv(csvText(value, table.columns[index]?.kind ?? 'text'))),
    );
    rows += 1;
    if (rows % CSV_ROWS_PER_CHUNK === 0) {
      yield chunk;
      chunk = '';
    }
  }
  if (chunk) yield chunk;
}

/**
 * Streams RFC 4180 CSV (CRLF line endings; fields with commas, quotes or line breaks quoted) to
 * `output`, then ends it. Waits whenever the client is slower than the database, and stops if
 * the client cancels the download.
 */
export async function writeCsv(table: ExportTable, output: Writable): Promise<void> {
  await pipeline(Readable.from(csvChunks(table)), output);
}

/** How often the Excel writer checks whether the client is keeping up. */
const XLSX_ROWS_PER_CHECK = 200;

/**
 * Resolves true once `output` can take more data, or false if the client has gone. exceljs does
 * not wait for a slow reader by itself, so without this a large workbook would pile up in memory.
 */
function readyForMore(output: Writable): Promise<boolean> {
  if (output.destroyed) return Promise.resolve(false);
  if (!output.writableNeedDrain) return Promise.resolve(true);
  return new Promise((resolve) => {
    const settle = (open: boolean) => {
      output.off('drain', onDrain);
      output.off('close', onClose);
      resolve(open);
    };
    const onDrain = () => settle(true);
    const onClose = () => settle(false);
    output.once('drain', onDrain);
    output.once('close', onClose);
  });
}

/**
 * Streams an Excel workbook to `output`, then ends it. Numbers stay numbers, so they can be
 * summed and charted. Stops early, closing the database cursor, if the client cancels.
 */
export async function writeXlsx(table: ExportTable, output: Writable): Promise<void> {
  const workbook = new ExcelJS.stream.xlsx.WorkbookWriter({ stream: output, useStyles: true });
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
  let rows = 0;
  for await (const row of table.rows) {
    sheet.addRow(row.map(excelValue)).commit();
    rows += 1;
    if (rows % XLSX_ROWS_PER_CHECK === 0 && !(await readyForMore(output))) break;
  }
  sheet.commit();
  await workbook.commit();
}
