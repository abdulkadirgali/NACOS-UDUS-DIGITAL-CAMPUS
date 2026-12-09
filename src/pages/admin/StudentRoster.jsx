import { useCallback, useEffect, useRef, useState } from 'react';
import { Trash2, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import Alert from '../../components/common/Alert';

const ADMISSION_REGEX = /^\d{2}(12101|12106|12107)\d{3}$/;
const PAGE_SIZE = 25;

export default function StudentRoster() {
  const [lines, setLines] = useState('');
  const [search, setSearch] = useState('');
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
    const { data, count, error: fetchError } = await query
      .order('full_name')
      .range(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE - 1);
    if (request !== requestId.current) return;
    if (fetchError) {
      setError(fetchError.message);
    } else {
      setRows(data);
      setTotal(count ?? 0);
    }
    setLoading(false);
  }, [page, search]);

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
    const input = lines.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    if (!input.length || input.length > 500) {
      setError('Enter between 1 and 500 students at a time.');
      return;
    }
    const students = [];
    for (const [index, line] of input.entries()) {
      const comma = line.indexOf(',');
      const admissionNumber = line.slice(0, comma).trim();
      const name = line.slice(comma + 1).trim();
      if (comma < 0 || !ADMISSION_REGEX.test(admissionNumber) || name.length < 2 || name.length > 120) {
        setError(`Check line ${index + 1}. Use a valid admission number, followed by a comma and full name.`);
        return;
      }
      if (students.some((student) => student.admission_number === admissionNumber)) {
        setError(`Admission number ${admissionNumber} appears more than once in this list.`);
        return;
      }
      students.push({ admission_number: admissionNumber, full_name: name });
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
            One student per line: admission number, full name. Add up to 500 at once.
          </p>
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
        <input
          className="input-field !w-auto !py-2 text-sm"
          aria-label="Search roster"
          placeholder="Search name or admission number"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(0); }}
        />
      </div>
      <div className="card !p-0 overflow-x-auto">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead><tr className="border-b border-dark-200 dark:border-dark-700">
            <th className="px-4 py-3">Full name</th>
            <th className="px-4 py-3">Admission number</th>
            <th className="px-4 py-3">Claim</th>
            <th className="px-4 py-3"><span className="sr-only">Actions</span></th>
          </tr></thead>
          <tbody>
            {loading ? <tr><td colSpan={4} className="p-6">Loading roster...</td></tr>
              : rows.length === 0 ? <tr><td colSpan={4} className="p-6">No students found.</td></tr>
                : rows.map((row) => (
                  <tr key={row.admission_number} className="border-b border-dark-100 dark:border-dark-700">
                    <td className="px-4 py-3">{row.full_name}</td>
                    <td className="px-4 py-3 font-mono">{row.admission_number}</td>
                    <td className="px-4 py-3">{row.claimed_by ? 'Claimed' : 'Unclaimed'}</td>
                    <td className="px-4 py-3 text-right">
                      <button type="button" disabled={busy} onClick={() => removeStudent(row)}
                        aria-label={`Remove ${row.full_name} from roster`} className="p-2 text-dark-500 hover:text-red-600 disabled:opacity-50">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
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
