import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { DEPARTMENTS } from '../../lib/constants';
import { parseRosterCsv } from '../../lib/rosterImport';
import Alert from '../../components/common/Alert';

const PAGE_SIZE = 25;

export default function StudentRoster() {
  const [lines, setLines] = useState('');
  const [search, setSearch] = useState('');
  const [department, setDepartment] = useState('');
  const [year, setYear] = useState('');
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const request = ++requestId.current;
    setLoading(true);
    let query = supabase.from('student_roster').select('*', { count: 'exact' });
    const term = search.trim().replace(/[%,()*\\]/g, ' ');
    if (term) query = query.or(`admission_number.ilike.%${term}%,full_name.ilike.%${term}%`);
    if (department || year.length === 2) {
      query = query.like('admission_number', `${year.length === 2 ? year : '__'}${department || '_____'}___`);
    }
    const { data, count, error: fetchError } = await query
      .order('admission_number')
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (request !== requestId.current) return;
    if (fetchError) {
      setError(fetchError.message);
    } else {
      setRows(data);
      setTotal(count ?? 0);
    }
    setLoading(false);
  }, [page, search, department, year]);

  useEffect(() => {
    const id = setTimeout(load, 250);
    return () => {
      clearTimeout(id);
      requestId.current += 1;
    };
  }, [load]);

  const addStudents = async (event) => {
    event.preventDefault();
    setError('');
    setNotice('');
    let students;
    try {
      students = parseRosterCsv(lines);
    } catch (parseError) {
      setError(parseError.message);
      return;
    }
    setBusy(true);
    const { error: insertError } = await supabase.from('student_roster').insert(students);
    setBusy(false);
    if (insertError) {
      setError(insertError.code === '23505'
        ? 'An admission number in this list is already on the roster. No students were added.'
        : insertError.message);
      return;
    }
    setLines('');
    setNotice(`${students.length} student${students.length === 1 ? '' : 's'} added. A single matching pending account is approved automatically; competing applications remain in review.`);
    if (page === 0) load();
    else setPage(0);
  };

  const readCsv = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError('');
    if (file.size > 1024 * 1024) {
      setError('CSV files must be no larger than 1 MB.');
      event.target.value = '';
      return;
    }
    try {
      setLines(await file.text());
    } catch (readError) {
      setError(`Could not read the CSV file: ${readError.message}`);
    }
    event.target.value = '';
  };

  const removeStudent = async (student) => {
    if (!window.confirm(`Remove ${student.full_name} (${student.admission_number}) from the roster? An existing active account with this number will be suspended.`)) return;
    setError('');
    setNotice('');
    setBusy(true);
    const { data, error: deleteError } = await supabase.from('student_roster')
      .delete().eq('admission_number', student.admission_number).select('admission_number');
    setBusy(false);
    if (deleteError || !data?.length) {
      setError(deleteError?.message || 'The roster entry could not be removed.');
      return;
    }
    setNotice('Student removed from the roster. Any active account for this number has been suspended.');
    if (rows.length === 1 && page > 0) setPage(page - 1);
    else load();
  };

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">Student roster</h1>
        <p className="text-dark-600 dark:text-dark-300 mt-2">Add the official admission number and full name for each student.</p>
      </div>
      <Alert type="error">{error}</Alert>
      <Alert type="success">{notice}</Alert>
      <form className="card space-y-4" onSubmit={addStudents}>
        <div>
          <label htmlFor="roster-list" className="block font-semibold text-dark-900 dark:text-white">Students to add</label>
          <p id="roster-help" className="text-sm text-dark-600 dark:text-dark-300 mt-1">
            Paste or upload a CSV with admission number and full name. Add up to 500 at once.
          </p>
        </div>
        <div>
          <label htmlFor="roster-csv" className="block text-sm font-medium mb-2">Upload CSV</label>
          <input id="roster-csv" type="file" accept=".csv,text/csv" onChange={readCsv} />
        </div>
        <textarea
          id="roster-list"
          aria-describedby="roster-help"
          className="input-field min-h-[9rem] font-mono text-sm"
          placeholder={'2512101001, Amina Usman Bello\n2512106002, Maryam Yusuf'}
          value={lines}
          onChange={(event) => setLines(event.target.value)}
          required
        />
        <button type="submit" className="btn-primary disabled:opacity-60" disabled={busy}>
          {busy ? 'Saving...' : 'Add students'}
        </button>
      </form>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl">Roster</h2>
          <p className="text-sm text-dark-600 dark:text-dark-300">{total} students</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            className="input-field !w-auto !py-2 text-sm"
            aria-label="Search roster"
            placeholder="Search name or admission number"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(0); }}
          />
          <select className="input-field !w-auto !py-2 text-sm" aria-label="Department" value={department}
            onChange={(event) => { setDepartment(event.target.value); setPage(0); }}>
            <option value="">All departments</option>
            {Object.entries(DEPARTMENTS).map(([code, name]) => <option key={code} value={code}>{name}</option>)}
          </select>
          <input className="input-field !w-32 !py-2 text-sm" aria-label="Admission year (YY)" placeholder="Year (YY)"
            inputMode="numeric" maxLength={2} value={year}
            onChange={(event) => { setYear(event.target.value.replace(/\D/g, '')); setPage(0); }} />
        </div>
      </div>
      <div className="card !p-0 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead><tr className="border-b border-dark-200 dark:border-dark-700">
            <th className="px-4 py-3">Full name</th>
            <th className="px-4 py-3">Admission number</th>
            <th className="px-4 py-3">Department / year</th>
            <th className="px-4 py-3">Claim</th>
            <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={5} className="p-6">Loading roster...</td></tr>
              : rows.length === 0 ? <tr><td colSpan={5} className="p-6">No students found.</td></tr>
                : rows.map((row, index) => (
                  <Fragment key={row.admission_number}>
                  {(index === 0 || rows[index - 1].admission_number.slice(0, 7) !== row.admission_number.slice(0, 7)) && (
                    <tr className="bg-dark-50 dark:bg-dark-800">
                      <th colSpan={5} className="px-4 py-2 text-sm text-dark-600 dark:text-dark-300">
                        {DEPARTMENTS[row.admission_number.slice(2, 7)]} · 20{row.admission_number.slice(0, 2)}
                      </th>
                    </tr>
                  )}
                  <tr className="border-b border-dark-100 dark:border-dark-700">
                    <td className="px-4 py-3">{row.full_name}</td>
                    <td className="px-4 py-3 font-mono">{row.admission_number}</td>
                    <td className="px-4 py-3">{DEPARTMENTS[row.admission_number.slice(2, 7)]} / 20{row.admission_number.slice(0, 2)}</td>
                    <td className="px-4 py-3">{row.claimed_by ? 'Claimed' : 'Unclaimed'}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" disabled={busy} onClick={() => removeStudent(row)}
                        aria-label={`Remove ${row.full_name} from roster`} className="p-2 text-dark-500 hover:text-red-600 disabled:opacity-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                  </Fragment>
                ))}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-sm text-dark-600 dark:text-dark-300">
        <span>Page {page + 1} of {pages}</span>
        <div className="flex gap-2">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-secondary !px-3 !py-2 disabled:opacity-40" aria-label="Previous page"><ChevronLeft className="w-4 h-4" /></button>
          <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)} className="btn-secondary !px-3 !py-2 disabled:opacity-40" aria-label="Next page"><ChevronRight className="w-4 h-4" /></button>
        </div>
      </div>
    </div>
  );
}
