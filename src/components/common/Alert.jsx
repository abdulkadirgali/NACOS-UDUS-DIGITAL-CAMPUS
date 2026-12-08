export default function Alert({ type = 'error', children, className = '' }) {
  if (!children) return null;
  const styles =
    type === 'error'
      ? 'bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400'
      : type === 'info'
        ? 'bg-nacos-gold/10 text-nacos-goldDark dark:text-nacos-gold'
        : 'bg-nacos-emerald/10 text-nacos-emeraldDark dark:text-nacos-emerald';
  return (
    <div role={type === 'error' ? 'alert' : 'status'} className={`p-3 rounded-lg text-sm ${styles} ${className}`}>
      {children}
    </div>
  );
}
