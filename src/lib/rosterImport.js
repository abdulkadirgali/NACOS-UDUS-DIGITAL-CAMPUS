import Papa from 'papaparse';

const ADMISSION_REGEX = /^\d{2}(12101|12106|12107)\d{3}$/;

export function parseRosterCsv(input) {
  const parsed = Papa.parse(input, { skipEmptyLines: 'greedy' });
  if (parsed.errors.length) {
    throw new Error(`Invalid CSV: ${parsed.errors[0].message}`);
  }
  const rows = parsed.data;
  const first = rows[0]?.[0]?.replace(/^\uFEFF/, '').trim().toLowerCase().replace(/[\s_]+/g, ' ');
  const hasHeader = first === 'admission number' || first === 'admission no';
  if (hasHeader && (rows[0].length !== 2 ||
    !['full name', 'name'].includes(rows[0][1].trim().toLowerCase().replace(/[\s_]+/g, ' ')))) {
    throw new Error('CSV headers must be admission_number and full_name.');
  }
  const data = hasHeader ? rows.slice(1) : rows;
  if (!data.length || data.length > 500) {
    throw new Error('Enter between 1 and 500 students at a time.');
  }

  const seen = new Set();
  return data.map((row, index) => {
    const line = index + (hasHeader ? 2 : 1);
    if (row.length !== 2) {
      throw new Error(`Check row ${line}. Use two columns: admission number and full name.`);
    }
    const admissionNumber = row[0].trim();
    const name = row[1].trim();
    if (!ADMISSION_REGEX.test(admissionNumber) || name.length < 2 || name.length > 120 || /[\r\n]/.test(name)) {
      throw new Error(`Check row ${line}. Use a valid admission number and full name.`);
    }
    if (seen.has(admissionNumber)) {
      throw new Error(`Admission number ${admissionNumber} appears more than once in this list.`);
    }
    seen.add(admissionNumber);
    return { admission_number: admissionNumber, full_name: name };
  });
}
