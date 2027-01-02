import { Component, type ReactNode } from 'react';
import { perfEvent } from '../../shared/lib/perf';

interface Props {
  /** What couldn’t be opened. */
  what?: string;
  children: ReactNode;
}

/** Says that something couldn’t be opened, and offers to try again. */
export const NotOpened = ({ what = 'The game' }: { what?: string }) => (
  <div className="not-opened" role="alert">
    <p>{what} couldn’t be opened. Reload the page to try again.</p>
    <button type="button" className="button primary" onClick={() => location.reload()}>
      Reload page
    </button>
  </div>
);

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
    return this.state.failed ? <NotOpened what={this.props.what} /> : this.props.children;
  }
}
