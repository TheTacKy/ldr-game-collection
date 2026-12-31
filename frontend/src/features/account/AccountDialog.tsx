import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Problem } from '../../shared/lib/api';
import { ConfirmButton } from '../../shared/ui/ConfirmButton';
import type { AccountHandle } from './useAccount';

export type AccountStep = 'choose' | 'up' | 'in' | 'mine';
interface Props {
  handle: AccountHandle;
  /** `choose` is for somebody about to create a room, `mine` for somebody signed in. */
  start: AccountStep;
  onGuest: () => void;
  /** They have just signed up or in. */
  onSignedIn: () => void;
  onClose: () => void;
}

const HEADINGS: Record<AccountStep, string> = {
  choose: 'Create a room',
  up: 'Sign up',
  in: 'Sign in',
  mine: 'Your account',
};

/** Signing up, in and out. Continuing as a guest is always possible. */
export function AccountDialog({ handle, start, onGuest, onSignedIn, onClose }: Props) {
  const { account, signUp, signIn, signOut, remove, forgetSeen } = handle;
  const [step, setStep] = useState(start);
  const [login, setLogin] = useState({ username: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    setProblem(null);
    form.current?.querySelector('input')?.focus();
  }, [step]);

  async function attempt(action: () => Promise<void>, then: () => void) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      await action();
      then();
    } catch (error) {
      const found = error instanceof Problem ? error : new Problem('Something went wrong. Try again.');
      setProblem(found);
      if (found.field) form.current?.querySelector<HTMLInputElement>(`[name=${found.field}]`)?.focus();
      setBusy(false);
    }
  }
  const submit = (event: FormEvent) => {
    event.preventDefault();
    void attempt(() => (step === 'up' ? signUp(login) : signIn(login)), onSignedIn);
  };
  const message = problem && (
    <p id="account-problem" className="problem" role="alert">
      {problem.message}
    </p>
  );
  const field = (name: 'username' | 'password', label: string, autoComplete: string) => {
    const wrong = problem?.field === name;
    return (
      <div className="field">
        <label htmlFor={`account-${name}`}>{label}</label>
        <input
          id={`account-${name}`}
          name={name}
          type={name === 'password' ? 'password' : 'text'}
          value={login[name]}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          onChange={(e) => setLogin({ ...login, [name]: e.target.value })}
          aria-invalid={wrong}
          aria-describedby={wrong ? 'account-problem' : undefined}
        />
        {wrong && message}
      </div>
    );
  };

  return (
    <dialog ref={ref} className="account" aria-labelledby="account-title" onCancel={onClose}>
      <div className="account-top">
        <h2 id="account-title">{HEADINGS[step]}</h2>
        <button type="button" className="button small" onClick={onClose}>
          Close
        </button>
      </div>
      {step === 'choose' && (
        <div className="account-choices">
          <button type="button" className="button primary big" onClick={onGuest}>
            Continue as guest
          </button>
          <button type="button" className="button big" onClick={() => setStep('up')}>
            Sign up
          </button>
          <button type="button" className="button big" onClick={() => setStep('in')}>
            Sign in
          </button>
          <p className="hint">An account keeps your avatars, for any laptop.</p>
        </div>
      )}
      {(step === 'up' || step === 'in') && (
        <form ref={form} className="account-form" onSubmit={submit} noValidate>
          {field('username', 'Username', 'username')}
          {field('password', 'Password', step === 'up' ? 'new-password' : 'current-password')}
          {step === 'up' && <p className="hint">Keep it safe. A forgotten password can’t be reset yet.</p>}
          {!problem?.field && message}
          <button type="submit" className="button primary big" disabled={busy}>
            {HEADINGS[step]}
          </button>
          <button type="button" className="text-button" onClick={() => setStep(step === 'up' ? 'in' : 'up')}>
            {step === 'up' ? 'I already have an account' : 'I don’t have an account yet'}
          </button>
        </form>
      )}
      {step === 'mine' && account && (
        <div className="account-choices">
          <p>
            You’re signed in as <strong>{account.username}</strong>.
          </p>
          <button type="button" className="button" disabled={busy} onClick={() => attempt(signOut, onClose)}>
            Sign out
          </button>
          <button
            type="button"
            className="button"
            disabled={busy || cleared}
            onClick={() =>
              attempt(forgetSeen, () => {
                setCleared(true);
                setBusy(false);
              })
            }
          >
            {cleared ? 'Cleared' : 'Forget which prompts I’ve seen'}
          </button>
          <p className="hint">Games bring up what you haven’t seen first.</p>
          <p className="hint">Deleting your account also deletes the avatars and faces saved in it.</p>
          <ConfirmButton
            label="Delete account"
            confirm="Delete it for good?"
            onConfirm={() => void attempt(remove, onClose)}
          />
          {message}
        </div>
      )}
    </dialog>
  );
}
