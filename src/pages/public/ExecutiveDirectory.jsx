export default function ExecutiveDirectory() {
  const executives = [
    { rank: 1, title: 'President', name: 'Executive Name', dept: '12101', verified: true },
    { rank: 2, title: 'General Secretary', name: 'Executive Name', dept: '12106', verified: true },
    { rank: 3, title: 'Software Director', name: 'Executive Name', dept: '12101', verified: true },
    { rank: 4, title: 'Academic Director', name: 'Executive Name', dept: '12107', verified: true },
    { rank: 5, title: 'PRO', name: 'Executive Name', dept: '12106', verified: true },
    { rank: 6, title: 'Welfare Director', name: 'Executive Name', dept: '12101', verified: true },
  ];

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8">
      <h1 className="font-display text-3xl md:text-5xl font-bold text-dark-900 dark:text-white mb-8">
        Executive Directory
      </h1>
      <div className="max-w-5xl mx-auto">
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {executives.map((e) => (
            <div key={e.rank} className="card">
              <div className="flex items-center gap-4 mb-4">
                <div className="w-12 h-12 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold font-bold">
                  {e.rank}
                </div>
                <div>
                  <h3 className="font-bold text-dark-900 dark:text-white">{e.name}</h3>
                  <span className="text-sm font-mono text-dark-600 dark:text-dark-300">{e.dept}</span>
                </div>
              </div>
              <p className="text-dark-600 dark:text-dark-300 text-sm font-medium">{e.title}</p>
              {e.verified && (
                <span className="inline-flex items-center gap-1 mt-3 text-xs text-nacos-emerald font-semibold">
                  <span className="w-2 h-2 rounded-full bg-nacos-emerald" /> Verified
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}