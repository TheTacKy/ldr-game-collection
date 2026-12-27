import { useEffect, useState } from 'react';
import { inviteLink, type Lobby } from '../lib/room';

export function LobbyPeople({ people }: { people: Lobby['people'] }) {
  const guests = people.filter((p) => !p.host);
  const others = guests.filter((p) => !p.you);
  const rows = people.map((p) => ({
    id: p.id,
    name: p.you ? 'You' : p.host ? 'Host' : others.length > 1 ? `Friend ${others.indexOf(p) + 1}` : 'Friend',
    status: p.ready ? 'Ready' : 'Not ready',
  }));
  if (rows.length < 2) rows.push({ id: 'empty', name: 'Friend', status: 'Not here yet' });
  return (
    <ul className="people" aria-label="In the lobby" aria-live="polite">
      {rows.map((r) => <li key={r.id} data-status={r.status}><span>{r.name}</span><span>{r.status}</span></li>)}
    </ul>
  );
}

export function InviteButton({ id }: { id: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('idle'), 2500);
    return () => clearTimeout(timer);
  }, [state]);
  if (state === 'failed') return <input className="invite" readOnly aria-label="Invite link" value={inviteLink(id)} autoFocus onFocus={(e) => e.target.select()} />;
  return (
    <button type="button" className="button" onClick={async () => {
      try { await navigator.clipboard.writeText(inviteLink(id)); setState('copied'); } catch { setState('failed'); }
    }}><span aria-live="polite">{state === 'copied' ? 'Link copied' : 'Copy invite link'}</span></button>
  );
}
