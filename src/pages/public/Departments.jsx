import { Link } from 'react-router-dom';
import { Laptop, Code, Shield } from 'lucide-react';

const departments = [
  { code: '12101', name: 'Computer Science', icon: <Laptop className="w-5 h-5" />, desc: 'Algorithms, data structures, and systems' },
  { code: '12106', name: 'Software Engineering', icon: <Code className="w-5 h-5" />, desc: 'SDLC, testing, and deployment' },
  { code: '12107', name: 'Cybersecurity', icon: <Shield className="w-5 h-5" />, desc: 'Security, forensics, and risk' },
];

export default function Departments() {
  return (
    <div className="px-4 py-12 md:px-6 lg:px-8">
      <h1 className="font-display text-3xl md:text-5xl font-bold text-dark-900 dark:text-white mb-8">
        Departments
      </h1>
      <div className="max-w-4xl mx-auto">
        {departments.map((dept) => (
          <Link
            key={dept.code}
            to="/class-links"
            className="card flex items-center gap-4 p-6 hover:border-nacos-emerald transition-colors duration-200"
          >
            <div className="w-14 h-14 bg-nacos-emerald/10 rounded-2xl flex items-center justify-center text-nacos-emerald">
              {dept.icon}
            </div>
            <div>
              <h3 className="font-bold text-dark-900 dark:text-white text-lg">{dept.name}</h3>
              <span className="text-xs font-mono bg-dark-100 dark:bg-dark-700 px-2 py-1 rounded text-dark-600 dark:text-dark-300 block mb-1">
                {dept.code}
              </span>
              <p className="text-sm text-dark-600 dark:text-dark-300">{dept.desc}</p>
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}