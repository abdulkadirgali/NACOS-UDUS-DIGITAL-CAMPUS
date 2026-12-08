import { useEffect, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import Alert from '../../components/common/Alert';

async function downloadPdf(cert, holderName) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const w = doc.internal.pageSize.getWidth();
  const h = doc.internal.pageSize.getHeight();

  doc.setDrawColor(5, 150, 105);
  doc.setLineWidth(6);
  doc.rect(24, 24, w - 48, h - 48);

  doc.setTextColor(5, 150, 105);
  doc.setFontSize(18);
  doc.text('NACOS UDUS ACADEMY', w / 2, 90, { align: 'center' });
  doc.setTextColor(30, 30, 30);
  doc.setFontSize(34);
  doc.text('Certificate of Completion', w / 2, 150, { align: 'center' });
  doc.setFontSize(14);
  doc.text('This certifies that', w / 2, 200, { align: 'center' });
  doc.setFontSize(28);
  doc.text(holderName || 'Learner', w / 2, 245, { align: 'center' });
  doc.setFontSize(14);
  doc.text('has successfully completed the course', w / 2, 285, { align: 'center' });
  doc.setFontSize(22);
  doc.text(cert.courses?.title || 'Course', w / 2, 325, { align: 'center' });
  doc.setFontSize(11);
  doc.text(`Issued ${new Date(cert.issued_at).toLocaleDateString()}`, w / 2, 400, { align: 'center' });
  doc.text(`Verification code: ${cert.verification_code}`, w / 2, 420, { align: 'center' });
  doc.text(`Verify at ${window.location.origin}/verify/${cert.verification_code}`, w / 2, 438, { align: 'center' });

  doc.save(`certificate-${cert.verification_code}.pdf`);
}

export default function AcademyCertificates() {
  const { user, profile } = useAuth();
  const [certificates, setCertificates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!user) return;
    supabase
      .from('certificates')
      .select('*, courses(title, track)')
      .eq('user_id', user.id)
      .order('issued_at', { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (fetchError) setError(fetchError.message);
        setCertificates(data || []);
        setLoading(false);
      });
  }, [user]);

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
      <Alert type="error">{error}</Alert>
      <div className="card">
        {certificates.length === 0 ? (
          <p className="text-dark-500 dark:text-dark-400 text-center py-8">
            No certificates yet. Complete academy courses to earn certificates.
          </p>
        ) : (
          <div className="space-y-4">
            {certificates.map((cert) => (
              <div key={cert.id} className="p-4 border border-dark-100 dark:border-dark-700 rounded-lg flex justify-between items-start gap-4">
                <div>
                  <h3 className="font-bold text-dark-900 dark:text-white">{cert.courses?.title}</h3>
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
                  <button
                    onClick={() => downloadPdf(cert, profile?.full_name)}
                    className="text-sm text-nacos-emerald hover:underline"
                  >
                    Download PDF
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
