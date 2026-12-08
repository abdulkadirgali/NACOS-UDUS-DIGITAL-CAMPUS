import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { CheckCircle, FileText } from 'lucide-react';

export default function VerifyCertificate() {
  const { code } = useParams();
  const [certificate, setCertificate] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchCertificate = async () => {
    const { data, error } = await supabase
      .from('certificates')
      .select(`
        *,
        profiles(full_name, email, admission_number),
        courses(title, track)
      `)
      .eq('verification_code', code)
      .single();

    if (!error && data) {
      setCertificate(data);
    }
    setLoading(false);
  };

  if (loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center">
        <div className="w-12 h-12 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-4 text-dark-600 dark:text-dark-300">Verifying certificate...</p>
      </div>
    );
  }

  if (!certificate) {
    return (
      <div className="flex h-screen flex-col items-center justify-center text-center p-6">
        <div className="w-16 h-16 rounded-full bg-red-100 dark:bg-red-900/30 flex items-center justify-center text-red-600 dark:text-red-400 mb-4">
          <FileText className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Certificate Not Found</h2>
        <p className="text-dark-600 dark:text-dark-300">The verification code does not match any issued certificate.</p>
      </div>
    );
  }

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8 max-w-2xl mx-auto">
      <div className="card p-8">
        <div className="flex justify-between items-start mb-6">
          <div>
            <CheckCircle className="w-8 h-8 text-nacos-emerald" />
          </div>
          <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300">
            {certificate.verification_code}
          </span>
        </div>
        <h2 className="text-2xl font-bold text-dark-900 dark:text-white mb-2">
          Certificate of Completion
        </h2>
        <p className="text-dark-600 dark:text-dark-300 mb-6">
          This certifies that <span className="font-semibold">{certificate.profiles?.full_name}</span>
          has successfully completed the <span className="font-semibold">{certificate.courses?.title}</span> course.
        </p>
        <div className="space-y-3 text-sm text-dark-600 dark:text-dark-300">
          <p><span className="font-semibold dark:text-white">Student:</span> {certificate.profiles?.full_name}</p>
          <p><span className="font-semibold dark:text-white">Course:</span> {certificate.courses?.title}</p>
          <p><span className="font-semibold dark:text-white">Issued:</span> {new Date(certificate.issued_at).toLocaleDateString()}</p>
        </div>
      </div>
    </div>
  );
}