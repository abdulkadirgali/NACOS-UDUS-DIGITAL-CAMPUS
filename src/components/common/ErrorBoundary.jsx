import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-dark-50 dark:bg-dark-900">
        <div className="card max-w-md text-center p-8">
          <h1 className="text-xl font-bold text-dark-900 dark:text-white mb-2">Something went wrong</h1>
          <p className="text-dark-600 dark:text-dark-300 text-sm mb-6">
            An unexpected error occurred. Reloading usually fixes it.
          </p>
          <button className="btn-primary" onClick={() => window.location.assign('/')}>
            Reload the app
          </button>
        </div>
      </div>
    );
  }
}
