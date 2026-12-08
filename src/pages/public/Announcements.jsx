export default function Announcements() {
  const announcements = [
    { title: 'Welcome to NACOS UDUS Digital Campus', content: 'The portal is now live for all verified students.', date: 'Today', pinned: true },
    { title: 'CBT Practice Exams Available', content: 'Departmental CBT practice exams are now open for 100L-400L students.', date: 'Yesterday', pinned: false },
    { title: 'Academy Applications Open', content: 'External learners can now apply to NACOS Academy tracks.', date: '2 days ago', pinned: false },
  ];

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8">
      <h1 className="font-display text-3xl md:text-5xl font-bold text-dark-900 dark:text-white mb-8">
        Announcements
      </h1>
      <div className="max-w-3xl mx-auto space-y-4">
        {announcements.map((a, i) => (
          <div key={i} className="card flex justify-between items-start gap-4">
            <div>
              {a.pinned && (
                <span className="inline-block px-2 py-1 bg-nacos-emerald/10 text-nacos-emerald text-xs font-bold rounded mb-2">
                  Pinned
                </span>
              )}
              <h3 className="font-bold text-dark-900 dark:text-white">{a.title}</h3>
              <p className="text-dark-600 dark:text-dark-300 mt-2">{a.content}</p>
              <p className="text-xs text-dark-400 dark:text-dark-500 mt-3">{a.date}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}