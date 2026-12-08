import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { FileText, CheckCircle } from 'lucide-react';

export default function AcademyCertificates() {
  const { profile } = useAuth();
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.id) return;
    supabase
      .from('certificates')
      .select(`
        *,
        courses(title, track)
      `)
      .eq('user_id', profile.id)
      .order('issued_at', { ascending: false })
      .then(({ data }) => {
        setCertificates(data || []);
        setLoading(false);
      });
  }, [profile]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading certificates...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        My Certificates
      </h1>
      <div className="card">
        <div className="p-6">
          {certificates.length === 0 ? (
            <p className="text-dark-500 dark:text-dark-400 text-center py-8">
              No certificates yet. Complete academy courses to earn certificates.
            </p>
          ) : (
            <div className="space-y-4">
              {certificates.map((cert) => (
                <div key={cert.id} className="p-4 border border-dark-100 dark:border-dark-700 rounded-lg flex justify-between items-start">
                  <div>
                    <h3 className="font-bold text-dark-900 dark:text-white">
                      {cert.courses?.title}
                    </h3>
                    <p className="text-dark-600 dark:text-dark-300 text-sm">
                      {cert.courses?.track} • Verification: {cert.verification_code}
                    </p>
                    <p className="text-xs text-dark-400 dark:text-dark-500 mt-1">
                      Issued {new Date(cert.issued_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-nacos-emerald/10 flex items-center justify-center text-nacos-emerald">
                      <CheckCircle className="w-4 h-4" />
                    </div>
                    <button className="text-sm text-nacos-emerald hover:underline">
                      Download PDF
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}