import { Component, type ReactNode } from 'react';
import { perfEvent } from '../../shared/lib/perf';

interface Props {
  /** What couldn’t be opened. */
  what?: string;
  children: ReactNode;
}

/** A failed download should leave a recovery action instead of a blank page. */
export class GameBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch() {
    perfEvent('game.load.failed');
  }

  render() {
    if (this.state.failed)
      return (
        <div className="game-loading" role="alert">
          <p>{this.props.what ?? 'The game'} couldn’t be opened. Reload the page to try again.</p>
          <button type="button" className="button primary" onClick={() => location.reload()}>
            Reload page
          </button>
        </div>
      );
    return this.props.children;
  }
}
