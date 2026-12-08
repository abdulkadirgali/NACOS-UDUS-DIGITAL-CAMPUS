import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CheckCircle, FileText, Search } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function VerifyCertificate() {
  const { code } = useParams();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(!!code);

  useEffect(() => {
    if (!code) {
      setCertificate(null);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    supabase.rpc('verify_certificate', { p_code: code.trim() }).then(({ data }) => {
      if (cancelled) return;
      setCertificate(data?.[0] || null);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [code]);

  const submit = (e) => {
    e.preventDefault();
    const value = input.trim();
    if (value) navigate(`/verify/${encodeURIComponent(value)}`);
  };

  const lookupForm = (
    <form onSubmit={submit} className="flex gap-2 w-full max-w-md mt-6">
      <input
        className="input-field flex-1"
        placeholder="Enter verification code"
        aria-label="Verification code"
        value={input}
        onChange={(e) => setInput(e.target.value)}
      />
      <button type="submit" className="btn-primary flex items-center gap-2">
        <Search className="w-4 h-4" /> Verify
      </button>
    </form>
  );

  if (!code) {
    return (
      <div className="flex flex-col items-center justify-center text-center px-4 py-24">
        <div className="w-16 h-16 rounded-full bg-nacos-emerald/10 flex items-center justify-center text-nacos-emerald mb-4">
          <CheckCircle className="w-8 h-8" />
        </div>
        <h1 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">Verify a Certificate</h1>
        <p className="text-dark-600 dark:text-dark-300">
          Enter the verification code printed on a NACOS Academy certificate.
        </p>
        {lookupForm}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-24">
        <div className="w-12 h-12 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-4 text-dark-600 dark:text-dark-300">Verifying certificate...</p>
      </div>
    );
  }

  if (!certificate) {
    return (
      <div className="flex flex-col items-center justify-center text-center px-4 py-24">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400 mb-4">
          <FileText className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Certificate Not Found</h2>
        <p className="text-dark-600 dark:text-dark-300">The verification code does not match any issued certificate.</p>
        {lookupForm}
      </div>
    );
  }

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-2xl mx-auto">
      <div className="card p-8">
        <div className="flex justify-between items-start mb-6">
          <CheckCircle className="w-8 h-8 text-nacos-emerald" />
          <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300">
            {certificate.verification_code}
          </span>
        </div>
        <h2 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">Certificate of Completion</h2>
        <p className="text-dark-600 dark:text-dark-300 mb-6">
          This certifies that <span className="font-semibold">{certificate.holder_name}</span>{' '}
          has successfully completed the <span className="font-semibold">{certificate.course_title}</span> course.
        </p>
        <div className="space-y-3 text-sm text-dark-600 dark:text-dark-300">
          <p><span className="font-semibold dark:text-white">Holder:</span> {certificate.holder_name}</p>
          <p><span className="font-semibold dark:text-white">Course:</span> {certificate.course_title}</p>
          <p><span className="font-semibold dark:text-white">Track:</span> {certificate.course_track}</p>
          <p><span className="font-semibold dark:text-white">Issued:</span> {new Date(certificate.issued_at).toLocaleDateString()}</p>
        </div>
      </div>
    </div>
  );
}
