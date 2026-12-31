import { useMemo } from 'react';

/** The same object for as long as it says the same, though every message from the server brings a new one. */
export function useSteady<T>(value: T): T {
  const says = JSON.stringify(value);
  return useMemo(() => value, [says]);
}
