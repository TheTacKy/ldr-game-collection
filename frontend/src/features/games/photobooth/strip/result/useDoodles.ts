import { useEffect, useMemo } from 'react';
import type { SharedRoom } from '../../../../room/useRoom';
import type { BoothMessage } from '../../messages';
import { DoodleBook } from './doodleBook';

/** Keeps up with what both draw on the strip, whichever page we're on. */
export function useDoodles({ listen, play, connection, me }: SharedRoom) {
  const book = useMemo(() => new DoodleBook(me, play), [me, play]);
  useEffect(
    () =>
      listen((heard) => {
        const message = heard as BoothMessage;
        if (message.type === 'booth') book.heard(message);
        else if ('by' in message) book.receive(message);
      }),
    [listen, book],
  );
  useEffect(() => book.reconnect(), [connection, book]);
  return book;
}
