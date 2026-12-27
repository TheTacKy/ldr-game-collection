import type { ReactNode } from 'react';

export const APP_NAME = 'Photobooth';

export function TopBar({ children }: { children?: ReactNode }) {
  return <header className="topbar"><span className="wordmark">{APP_NAME}</span>{children}</header>;
}
