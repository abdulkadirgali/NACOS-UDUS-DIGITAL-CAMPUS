import { useState } from 'react';
import { BookOpen, FolderGit2 } from 'lucide-react';
import AdminCourseManager from '../../components/academy/AdminCourseManager';
import AdminSubmissionReview from '../../components/academy/AdminSubmissionReview';

export default function AcademyManager() {
  const [activeTab, setActiveTab] = useState('courses');

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-dark-900 dark:text-white">Academy Manager</h1>
          <p className="text-sm text-dark-500 dark:text-dark-400">
            Manage tracks, weekly modules, and capstone project reviews.
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('courses')}
            className={`px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition ${
              activeTab === 'courses'
                ? 'bg-nacos-emerald text-white'
                : 'bg-dark-100 dark:bg-dark-800 text-dark-700 dark:text-dark-300'
            }`}
          >
            <BookOpen className="w-4 h-4" />
            Courses & Modules
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('submissions')}
            className={`px-4 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition ${
              activeTab === 'submissions'
                ? 'bg-nacos-emerald text-white'
                : 'bg-dark-100 dark:bg-dark-800 text-dark-700 dark:text-dark-300'
            }`}
          >
            <FolderGit2 className="w-4 h-4" />
            Capstone Reviews
          </button>
        </div>
      </div>

      {activeTab === 'courses' ? <AdminCourseManager /> : <AdminSubmissionReview />}
    </div>
  );
}
