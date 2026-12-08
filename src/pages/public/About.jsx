import { Link } from 'react-router-dom';
import { GraduationCap, Users, ShieldCheck, MapPin } from 'lucide-react';

export default function About() {
  return (
    <div className="space-y-12 px-4 py-12 md:px-6 lg:px-8">
      <section>
        <h1 className="font-display text-3xl md:text-5xl font-bold text-dark-900 dark:text-white mb-4">
          About NACOS UDUS
        </h1>
        <p className="text-lg text-dark-600 dark:text-dark-300 leading-relaxed max-w-3xl">
          The National Association of Computer Science Students (NACOS) at Usmanu Danfodiyo
          University Sokoto (UDUS) represents students across Computer Science, Software
          Engineering, and Cybersecurity departments.
        </p>
      </section>

      <section className="bg-dark-50 dark:bg-dark-800 rounded-2xl p-8">
        <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-6">Our Departments</h2>
        <div className="grid md:grid-cols-3 gap-6">
          {[
            { code: '12101', name: 'Computer Science', desc: 'Core computing and software development' },
            { code: '12106', name: 'Software Engineering', desc: 'Systematic software development lifecycle' },
            { code: '12107', name: 'Cybersecurity', desc: 'Information security and digital forensics' },
          ].map((dept) => (
            <div key={dept.code} className="card p-6">
              <h3 className="font-bold text-dark-900 dark:text-white">{dept.name}</h3>
              <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300">
                {dept.code}
              </span>
              <p className="text-sm text-dark-600 dark:text-dark-300 mt-3">{dept.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="text-xl font-bold text-dark-900 dark:text-white mb-6">Governance</h2>
        <p className="text-dark-600 dark:text-dark-300">
          NACOS UDUS operates with 16 elected executive offices, cohort moderators per
          department/level, and 3 permanent super admins. All student onboarding requires
          admin verification for security.
        </p>
      </section>
    </div>
  );
}