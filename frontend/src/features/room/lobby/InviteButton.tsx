import { useEffect, useState } from 'react';
import { inviteLink } from '../../../shared/lib/routes';

export function InviteButton({ code }: { code: string }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const link = inviteLink(code);
  useEffect(() => {
    if (state !== 'copied') return;
    const timer = setTimeout(() => setState('idle'), 2500);
    return () => clearTimeout(timer);
  }, [state]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setState('copied');
    } catch {
      setState('failed');
    }
  }
  // Without permission to copy, the link is shown so it can be copied by hand.
  if (state === 'failed')
    return (
      <input
        className="invite"
        readOnly
        aria-label="Invite link"
        value={link}
        autoFocus
        onFocus={(e) => e.target.select()}
      />
    );
  return (
    <button type="button" className="button" onClick={copy}>
      <span aria-live="polite">{state === 'copied' ? 'Link copied' : 'Copy invite link'}</span>
    </button>
  );
}
