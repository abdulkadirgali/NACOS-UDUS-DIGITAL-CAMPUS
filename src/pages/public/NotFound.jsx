import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex flex-col items-center justify-center text-center px-4 py-24">
      <div className="w-16 h-16 rounded-full bg-nacos-gold/10 text-nacos-gold flex items-center justify-center mb-4">
        <Compass className="w-8 h-8" />
      </div>
      <h1 className="text-3xl font-bold text-dark-900 dark:text-white mb-2">Page not found</h1>
      <p className="text-dark-600 dark:text-dark-300 mb-6">
        The page you are looking for does not exist or has moved.
      </p>
      <Link to="/" className="btn-primary">Back to home</Link>
    </div>
  );
}
