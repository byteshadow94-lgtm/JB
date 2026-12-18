/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Component, type ErrorInfo, type ReactNode } from 'react';
import JBApp from './renderer/JBApp';
import FloatingOrbDesktopApp from './renderer/components/FloatingOrbDesktopApp';

class JBErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('JB Error Boundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#05080f] text-slate-100 flex items-center justify-center p-6 pt-14 relative">
          <div className="jb-drag fixed top-0 inset-x-0 h-14 border-b border-rose-500/20 bg-[#05080f]" />
          <div className="max-w-md w-full rounded-xl border border-rose-500/40 bg-slate-950/90 p-6 space-y-3">
            <h1 className="text-lg font-semibold text-rose-300">JB hit a display error</h1>
            <p className="text-sm text-slate-300 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-sm font-semibold rounded-lg bg-cyan-500 text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              Reload JB
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  const isFloatingOrbWindow =
    typeof window !== 'undefined' && window.location.hash === '#floating';

  if (isFloatingOrbWindow) {
    return (
      <JBErrorBoundary>
        <FloatingOrbDesktopApp />
      </JBErrorBoundary>
    );
  }

  return (
    <JBErrorBoundary>
      <JBApp />
    </JBErrorBoundary>
  );
}
