import { EXPORT_FORMATS, REPORT_KINDS, addDays } from '@matz/shared';
import ExcelJS from 'exceljs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { LogEntryModel } from '../../src/models/log-entry.model.js';
import { createEmployee, createEntry, createTeam } from '../support/factories.js';
import { api, bearer, signIn, type SignedInEmployee } from '../support/http.js';
import { buildTestApp, useTestDatabase, type TestApp } from '../support/test-app.js';

const NOW = new Date('2026-09-24T05:00:00Z');
const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const FORMULA = '=HYPERLINK("http://evil.example","click")';

useTestDatabase();

let t: TestApp;
let admin: SignedInEmployee;

async function signedIn(
  employee: Awaited<ReturnType<typeof createEmployee>>,
): Promise<SignedInEmployee> {
  const session = await signIn(t, employee.email);
  return { ...session, employee, headers: bearer(session.accessToken) };
}

beforeEach(async () => {
  t = buildTestApp();
  t.clock.set(NOW);
  admin = await signedIn(await createEmployee({ role: 'admin' }));
});

const download = (kind: string, query: Record<string, string>, who: SignedInEmployee = admin) =>
  request(t.app)
    .get(api(`/reports/${kind}/export`))
    .query(query)
    .set(who.headers)
    .buffer(true)
    .parse((res, callback) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => callback(null, Buffer.concat(chunks)));
    });

describe('CSV export (D19, TL05, ADM03)', () => {
  it('downloads the Employee Hours Summary with a header row and a readable file name', async () => {
    const ali = await createEmployee({ name: 'Ali Raza' });
    await createEntry(ali, { date: '2026-09-22', startTime: '09:00', endTime: '10:30' });

    const response = await download('employee-hours', { format: 'csv' });

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/^text\/csv/);
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="matz-employee-hours-2026-09-01-to-2026-09-30.csv"',
    );
    const text = (response.body as Buffer).toString('utf8');
    const [header, row] = text.replace(/^\uFEFF/, '').split('\r\n');
    expect(header).toBe(
      'Employee,Worked hours,Project Work,Learning/Upskilling,Meeting,Admin/Documentation,Leave/Off,Bench,Learning share (%)',
    );
    expect(row).toBe('Ali Raza,1.50,0.00,0.00,1.50,0.00,0.00,0.00,0.0');
  });

  it('adds columns for the Admin entry types only once hours are logged against them (DEC-031)', async () => {
    const admin = await createEmployee({ name: 'Talha Sheikh', role: 'admin', team: null });
    await createEntry(admin, {
      date: '2026-09-22',
      entryType: 'other',
      startTime: '09:00',
      endTime: '10:00',
    });

    const response = await download('employee-hours', { format: 'csv' });

    const text = (response.body as Buffer).toString('utf8');
    const [header, row] = text.replace(/^\uFEFF/, '').split('\r\n');
    expect(header).toBe(
      'Employee,Worked hours,Project Work,Learning/Upskilling,Meeting,Admin/Documentation,Leave/Off,Bench,Other,Learning share (%)',
    );
    expect(row).toBe('Talha Sheikh,1.00,0.00,0.00,0.00,0.00,0.00,0.00,1.00,0.0');
  });

  it('escapes text that a spreadsheet would run as a formula', async () => {
    const attacker = await createEmployee({ name: FORMULA });
    await createEntry(attacker, { date: '2026-09-22' });

    const text = ((await download('employee-hours', { format: 'csv' })).body as Buffer).toString(
      'utf8',
    );

    expect(text).toContain(`"'=HYPERLINK(""http://evil.example"",""click"")"`);
  });

  it('exports raw entries for the chosen range', async () => {
    const team = await createTeam({ name: 'MERN' });
    const ali = await createEmployee({ name: 'Ali Raza', team });
    await createEntry(ali, {
      date: '2026-09-03',
      description: 'Sprint planning',
      startTime: '09:00',
      endTime: '10:00',
    });
    await createEntry(ali, { date: '2026-08-03', description: 'August work' });

    const text = (
      (await download('entries', { format: 'csv', from: '2026-09-01', to: '2026-09-30' }))
        .body as Buffer
    ).toString('utf8');

    const lines = text
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(lines[0]).toBe(
      'Date,Employee,Team,Type,Project,Skill,Description,Start,End,Hours,Status,Notes',
    );
    expect(lines.slice(1)).toEqual([
      '2026-09-03,Ali Raza,MERN,Meeting,,,Sprint planning,09:00,10:00,1.00,Completed,',
    ]);
  });
});

describe('Excel export (D19)', () => {
  it('downloads a workbook with numbers as numbers and formulas escaped', async () => {
    const attacker = await createEmployee({ name: FORMULA });
    await createEntry(attacker, { date: '2026-09-22', startTime: '09:00', endTime: '11:15' });

    const response = await download('employee-hours', { format: 'xlsx' });

    expect(response.headers['content-type']).toBe(XLSX_TYPE);
    const workbook = new ExcelJS.Workbook();
    // exceljs declares its input as an ArrayBuffer.
    await workbook.xlsx.load(new Uint8Array(response.body as Buffer).buffer);
    const sheet = workbook.worksheets[0]!;
    expect(sheet.getCell('A1').value).toBe('Employee');
    expect(sheet.getCell('A2').value).toBe(`'${FORMULA}`);
    expect(sheet.getCell('B2').value).toBe(2.25);
  });
});

describe('every report view can be exported (TL05, ADM03)', () => {
  const views = REPORT_KINDS.flatMap((kind) =>
    EXPORT_FORMATS.map((format) => [kind, format] as const),
  );

  it.each(views)('exports the %s view as %s', async (kind, format) => {
    const ali = await createEmployee({ name: 'Ali Raza' });
    await createEntry(ali, { date: '2026-09-22' });

    const response = await download(kind, { format });

    expect(response.status).toBe(200);
    expect(response.headers['content-disposition']).toBe(
      `attachment; filename="matz-${kind}-2026-09-01-to-2026-09-30.${format}"`,
    );
    expect((response.body as Buffer).length).toBeGreaterThan(0);
  });
});

describe('export scope (D19: only data the user may see)', () => {
  it("limits a Team Lead's export to their own team", async () => {
    const mern = await createTeam();
    const lead = await signedIn(await createEmployee({ role: 'team_lead', team: mern }));
    const colleague = await createEmployee({ name: 'Colleague', team: mern });
    const outsider = await createEmployee({ name: 'Outsider' });
    await createEntry(colleague, { date: '2026-09-22' });
    await createEntry(outsider, { date: '2026-09-22' });

    const text = ((await download('entries', { format: 'csv' }, lead)).body as Buffer).toString(
      'utf8',
    );

    expect(text).toContain('Colleague');
    expect(text).not.toContain('Outsider');
  });

  it("refuses a Team Lead another team's export", async () => {
    const lead = await signedIn(await createEmployee({ role: 'team_lead' }));
    const other = await createTeam();

    const response = await download('employee-hours', { format: 'csv', teamId: other.id }, lead);

    expect(response.status).toBe(403);
  });
});

describe('large exports (NFR03: five years of entries)', () => {
  const ENTRIES = 2_500;
  const PER_DAY = 10;

  async function seedManyEntries() {
    const team = await createTeam({ name: 'MERN' });
    const ali = await createEmployee({ name: 'Ali Raza', team });
    await LogEntryModel.insertMany(
      Array.from({ length: ENTRIES }, (_, index) => {
        const slot = index % PER_DAY;
        const start = 8 * 60 + slot * 30;
        const time = (minutes: number) =>
          `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
        return {
          employeeId: ali._id,
          teamId: team._id,
          date: addDays('2026-01-01', Math.floor(index / PER_DAY)),
          entryType: 'meeting',
          description: `Entry ${index}`,
          startTime: time(start),
          endTime: time(start + 30),
          minutes: 30,
          status: 'completed',
          notes: null,
        };
      }),
    );
  }

  it('streams every raw entry to CSV, in date and time order', async () => {
    await seedManyEntries();

    const response = await download('entries', {
      format: 'csv',
      from: '2026-01-01',
      to: '2026-12-31',
    });

    const lines = (response.body as Buffer)
      .toString('utf8')
      .replace(/^\uFEFF/, '')
      .trim()
      .split('\r\n');
    expect(lines).toHaveLength(ENTRIES + 1);
    expect(lines[1]).toBe('2026-01-01,Ali Raza,MERN,Meeting,,,Entry 0,08:00,08:30,0.50,Completed,');
    expect(lines.at(-1)).toContain(`Entry ${ENTRIES - 1}`);
  });

  it('streams every raw entry to Excel', async () => {
    await seedManyEntries();

    const response = await download('entries', {
      format: 'xlsx',
      from: '2026-01-01',
      to: '2026-12-31',
    });

    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(new Uint8Array(response.body as Buffer).buffer);
    const sheet = workbook.worksheets[0]!;
    expect(sheet.rowCount).toBe(ENTRIES + 1);
    expect(sheet.getCell('J2').value).toBe(0.5);
  });
});
