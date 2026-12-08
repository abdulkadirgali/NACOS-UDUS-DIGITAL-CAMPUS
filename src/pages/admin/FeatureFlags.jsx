import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { ToggleRight, ToggleLeft } from 'lucide-react';

const defaultFlags = [
  { name: 'cbt_practice', label: 'CBT Practice Exams', desc: 'Allow students to take timed CBT exams' },
  { name: 'academy_enrollment', label: 'Academy Enrollment', desc: 'Allow new academy course enrollments' },
  { name: 'student_verification', label: 'Student Verification', desc: 'Allow admin to verify pending students' },
  { name: 'complaints_box', label: 'Complaints Box', desc: 'Allow students to submit support tickets' },
  { name: 'resource_centre', label: 'Resource Centre', desc: 'Allow access to resource links' },
];

export default function FeatureFlags() {
  const [flags, setFlags] = useState(defaultFlags.map(f => ({ ...f, is_enabled: true })));
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.from('feature_flags').select('*').then(({ data }) => {
      if (data) {
        setFlags(data);
      }
      setLoading(false);
    });
  }, []);

  const toggleFlag = async (flag) => {
    const newEnabled = !flag.is_enabled;
    await supabase.from('feature_flags').update({ is_enabled: newEnabled }).eq('flag_name', flag.flag_name);
    setFlags(flags.map((f) => (f.flag_name === flag.flag_name ? { ...f, is_enabled: newEnabled } : f)));
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-12">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading feature flags...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
        Global Feature Kill-Switches
      </h1>
      <p className="text-dark-600 dark:text-dark-300">
        Super admins can enable/disable platform features globally.
      </p>
      <div className="space-y-3">
        {flags.map((flag) => (
          <div key={flag.flag_name} className="card p-4 flex justify-between items-center">
            <div>
              <h3 className="font-bold text-dark-900 dark:text-white">{flag.label}</h3>
              <p className="text-dark-600 dark:text-dark-300 text-sm">{flag.desc}</p>
            </div>
            <button
              onClick={() => toggleFlag(flag)}
              className={`w-14 h-7 rounded-full transition-colors ${flag.is_enabled ? 'bg-nacos-emerald' : 'bg-dark-300 dark:bg-dark-600'}`}
            >
              {flag.is_enabled ? (
                <ToggleRight className="w-4 h-4 text-white ml-2" />
              ) : (
                <ToggleLeft className="w-4 h-4 text-white -mr-1" />
              )}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}