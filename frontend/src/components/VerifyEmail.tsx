import { useState, type FormEvent } from 'react';
import { api } from '../api/client';
import { none, one, useWrite } from '../api/hooks';
import Info from './Info';
import { Button, Field, Problem, toast } from './ui';

/** Shown to a new account while the campus asks for a confirmed address. */
export default function VerifyEmail({ email }: { email: string }) {
  const [code, setCode] = useState('');
  const verify = useWrite(() =>
    api('/auth/verify-email', one.user, { method: 'POST', body: { code: code.trim() } }),
  );
  const resend = useWrite(() => api('/auth/resend-code', none, { method: 'POST' }));
  const submit = (e: FormEvent) => {
    e.preventDefault();
    verify.mutate(undefined, { onSuccess: () => toast('Confirmed. You can book now.') });
  };
  return (
    <form onSubmit={submit} className="space-y-3 bg-sun px-5 py-4 text-void md:rounded-card">
      <p className="font-semibold">
        Enter the 6 digits we sent to <span className="break-all">{email}</span> to start booking.
        Look in spam too.
        <Info label="the email code" more="many-accounts">
          Booking limits count per account. The code makes sure that one person has one account.
        </Info>
      </p>
      <div className="flex flex-wrap gap-2">
        <Field
          label="Code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="\s*\d{6}\s*"
          required
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <Button type="submit" look="dark" pending={verify.isPending}>
          Confirm
        </Button>
        <Button look="ghost" pending={resend.isPending} onClick={() => resend.mutate(undefined)}>
          Send a new code
        </Button>
      </div>
      {resend.isSuccess && <p role="status">A new code is on its way.</p>}
      <Problem error={verify.error ?? resend.error} />
    </form>
  );
}
