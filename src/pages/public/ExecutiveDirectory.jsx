import { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export default function ExecutiveDirectory() {
  const [offices, setOffices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    supabase.rpc('get_executive_directory').then(({ data, error: fetchError }) => {
      if (fetchError) setError(fetchError.message);
      setOffices(data || []);
      setLoading(false);
    });
  }, []);

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8">
      <h1 className="font-display text-3xl md:text-5xl font-bold text-dark-900 dark:text-white mb-8">
        Executive Directory
      </h1>
      <div className="max-w-5xl mx-auto">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
          </div>
        ) : error ? (
          <div className="card p-8 text-center" role="alert">The executive directory could not be loaded. Please try again later.</div>
        ) : offices.length === 0 ? (
          <div className="card p-8 text-center text-dark-500 dark:text-dark-400">
            The executive council has not been published yet.
          </div>
        ) : (
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {offices.map((o) => {
              const photo = o.photo_url || o.avatar_url;
              return (
                <div key={o.office_id} className="card">
                  <div className="flex items-center gap-4 mb-4">
                    {photo ? (
                      <img src={photo} alt="" className="w-12 h-12 rounded-full object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-full bg-nacos-gold/10 flex items-center justify-center text-nacos-gold font-bold">
                        {o.office_rank}
                      </div>
                    )}
                    <div>
                      <h3 className="font-bold text-dark-900 dark:text-white">
                        {o.holder_name || 'Vacant'}
                      </h3>
                      {o.holder_department && (
                        <span className="text-sm font-mono text-dark-600 dark:text-dark-300">{o.holder_department}</span>
                      )}
                    </div>
                  </div>
                  <p className="text-dark-600 dark:text-dark-300 text-sm font-medium">{o.office_title}</p>
                  {o.manifesto && (
                    <p className="text-dark-500 dark:text-dark-400 text-xs mt-2 line-clamp-3">{o.manifesto}</p>
                  )}
                  {o.holder_id && (
                    <span className="inline-flex items-center gap-1 mt-3 text-xs text-nacos-emerald font-semibold">
                      <span className="w-2 h-2 rounded-full bg-nacos-emerald" /> Verified
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
