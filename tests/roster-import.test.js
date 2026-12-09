import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRosterCsv } from '../src/lib/rosterImport.js';

test('imports CSV headers and quoted names without corrupting commas', () => {
  assert.deepEqual(parseRosterCsv('\uFEFFadmission_number,full_name\r\n2512101001,"Gali, Abdul"\r\n2512106002,Maryam Yusuf'), [
    { admission_number: '2512101001', full_name: 'Gali, Abdul' },
    { admission_number: '2512106002', full_name: 'Maryam Yusuf' },
  ]);
});

test('rejects invalid CSV, incorrect headers and duplicate admission numbers', () => {
  assert.throws(() => parseRosterCsv('admission_number,email\n2512101001,Test'), /headers/);
  assert.throws(() => parseRosterCsv('2512101001,First\n2512101001,Second'), /more than once/);
  assert.throws(() => parseRosterCsv('2512101001,"Unclosed'), /Invalid CSV/);
  assert.throws(() => parseRosterCsv('2512101001,Name,Extra'), /two columns/);
});
