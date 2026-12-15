import { useEffect, useState } from 'react';
import { MessageCircle, Send, Copy, Check } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { DEPARTMENTS } from '../../lib/constants';

const safeUrl = (url) => (/^https?:\/\//i.test(url) ? url : '#');

export default function ClassLinks() {
  const { profile } = useAuth();
  const [links, setLinks] = useState([]);
  const [copiedId, setCopiedId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile?.department || !profile?.level) {
      setLoading(false);
      return;
    }
    supabase
      .from('class_links')
      .select('*')
      .eq('department', profile.department)
      .eq('level', profile.level)
      .eq('is_active', true)
      .then(({ data }) => {
        setLinks(data || []);
        setLoading(false);
      });
  }, [profile]);

  const copyLink = async (id, url) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-[calc(100vh-140px)]">
        <div className="w-8 h-8 rounded-full bg-nacos-emerald animate-pulse" />
        <p className="mt-2 text-dark-600 dark:text-dark-300">Loading class links...</p>
      </div>
    );
  }

  const deptName = DEPARTMENTS[profile?.department] || profile?.department;

  return (
    <div className="space-y-6 max-w-xl mx-auto">
      <div>
        <h1 className="font-display text-3xl md:text-4xl font-bold text-dark-900 dark:text-white">
          Class Links
        </h1>
        <p className="text-dark-600 dark:text-dark-300 mt-1">
          Official WhatsApp & Telegram groups for {deptName} ({profile?.level})
        </p>
      </div>

      {links.length === 0 ? (
        <div className="card p-8 text-center">
          <p className="text-dark-500 dark:text-dark-400">
            No active class links for your cohort yet.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {links.map((link) => {
            const url = safeUrl(link.invite_url);
            return (
              <div key={link.id} className="card p-4 flex items-center gap-4">
                <div
                  className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${
                    link.platform === 'whatsapp'
                      ? 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400'
                      : 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400'
                  }`}
                >
                  {link.platform === 'whatsapp' ? (
                    <MessageCircle className="w-5 h-5" />
                  ) : (
                    <Send className="w-5 h-5" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-dark-900 dark:text-white">
                    {link.platform.charAt(0).toUpperCase() + link.platform.slice(1)} Group
                  </p>
                  <p className="text-xs text-dark-500 dark:text-dark-400 truncate">
                    {deptName} • {link.level}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyLink(link.id, url)}
                  className="p-2 rounded-lg border border-dark-200 dark:border-dark-700 text-dark-600 dark:text-dark-300 hover:border-nacos-emerald"
                  title="Copy invite link"
                >
                  {copiedId === link.id ? (
                    <Check className="w-4 h-4 text-nacos-emerald" />
                  ) : (
                    <Copy className="w-4 h-4" />
                  )}
                </button>
                <a
                  href={url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 bg-nacos-emerald text-white rounded-lg text-sm font-semibold hover:bg-emerald-700 transition-colors"
                >
                  Join
                </a>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
