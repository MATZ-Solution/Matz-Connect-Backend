import ExcelJS from 'exceljs';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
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
