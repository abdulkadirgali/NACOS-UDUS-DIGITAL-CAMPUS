import { useEffect, useState } from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { supabase } from '../../lib/supabase';

export default function Events() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Include events that started today so same-day events don't vanish at midnight.
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    supabase
      .from('events')
      .select('*')
      .gte('start_date', startOfToday.toISOString())
      .order('start_date')
      .then(({ data }) => {
        setEvents(data || []);
        setLoading(false);
      });
  }, []);

  return (
    <div className="px-4 py-12 md:px-6 lg:px-8">
      <h1 className="font-display text-3xl md:text-5xl font-bold text-dark-900 dark:text-white mb-8">
        Events Calendar
      </h1>
      <div className="max-w-3xl mx-auto space-y-4">
        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
          </div>
        ) : events.length === 0 ? (
          <div className="card p-8 text-center">
            <p className="text-dark-500 dark:text-dark-400 text-lg">
              No upcoming events. Check back for NACOS UDUS events.
            </p>
          </div>
        ) : (
          events.map((ev) => (
            <div key={ev.id} className="card">
              <h3 className="font-bold text-dark-900 dark:text-white">{ev.title}</h3>
              {ev.description && (
                <p className="text-dark-600 dark:text-dark-300 mt-2 whitespace-pre-line">{ev.description}</p>
              )}
              <div className="flex flex-wrap gap-4 mt-3 text-sm text-dark-500 dark:text-dark-400">
                <span className="flex items-center gap-1">
                  <Calendar className="w-4 h-4" />
                  {new Date(ev.start_date).toLocaleString()}
                </span>
                {ev.location && (
                  <span className="flex items-center gap-1">
                    <MapPin className="w-4 h-4" /> {ev.location}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
