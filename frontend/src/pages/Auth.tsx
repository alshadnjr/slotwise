import { Check } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Info from '../components/Info';
import Tiles from '../components/Tiles';
import { Button, Field, Problem } from '../components/ui';
import { useAuth } from '../lib/auth';
import { duration, outExpo, still } from '../styles/motion';

const demos = [
  ['Student', 'student1'],
  ['Staff', 'staff'],
  ['Admin', 'admin'],
] as const;
const facts = [
  ['7 days', 'How far ahead you can book.'],
  ['10 min', 'How long a waitlist offer is yours.'],
  ['15 min', 'After that, a no-show frees the slot.'],
] as const;

function Facts() {
  const [i, setI] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setI((n) => (n + 1) % facts.length), 4000);
    return () => clearInterval(id);
  }, []);
  return (
    <div className="h-24">
      <AnimatePresence mode="wait">
        <motion.p
          key={i}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -12 }}
          transition={{ duration: duration.ui }}
          className="font-mono"
        >
          <span className="block text-4xl text-volt">{facts[i]![0]}</span>
          {facts[i]![1]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

export default function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { signIn } = useAuth();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/app';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState<unknown>(null);
  const [step, setStep] = useState<'idle' | 'pending' | 'done'>('idle');
  const register = mode === 'register';

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setStep('pending');
    setError(null);
    const { name, ...login } = form;
    try {
      await signIn(mode, register ? { name, ...login } : login);
      setStep('done');
      setTimeout(() => navigate(from, { replace: true }), still() ? 0 : duration.sheet * 1000);
    } catch (e) {
      setError(e);
      setStep('idle');
    }
  };
  const field = (key: keyof typeof form) => ({
    value: form[key],
    required: true,
    check: true,
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });
  const fields = [
    register && <Field key="n" label="Name" autoComplete="name" {...field('name')} />,
    <Field key="e" label="Campus email" type="email" autoComplete="email" {...field('email')} />,
    <Field
      key="p"
      label="Password"
      type="password"
      minLength={register ? 8 : undefined}
      autoComplete={register ? 'new-password' : 'current-password'}
      {...field('password')}
    />,
  ].filter(Boolean);

  return (
    <motion.div
      animate={step === 'done' ? { scale: 0.98, opacity: 0 } : { scale: 1, opacity: 1 }}
      transition={{ duration: duration.ui, delay: step === 'done' ? 0.12 : 0 }}
      className="grid min-h-svh bg-paper max-md:grid-rows-[auto_1fr] md:grid-cols-[55fr_45fr]"
    >
      <aside className="relative flex flex-col justify-between overflow-hidden bg-void px-5 py-4 text-white max-md:h-45 md:p-10">
        <Link to="/" className="display relative z-10 flex min-h-11 w-max items-center text-2xl">
          Slotwise
        </Link>
        <Tiles className="max-md:absolute max-md:-right-28 max-md:-bottom-16 max-md:w-96 md:-mx-10 md:w-[calc(100%+80px)]" />
        <div className="max-md:hidden">
          <Facts />
        </div>
      </aside>
      <main className="flex flex-col justify-center overflow-x-clip px-5 py-8 md:px-14">
        <motion.div
          initial={{ opacity: 0, x: 24 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: duration.sheet, ease: outExpo }}
          className="mx-auto w-full max-w-md"
        >
          <h1 className="mb-6 text-4xl md:text-7xl">
            {register ? 'Get on the board.' : 'Back in the game.'}
          </h1>
          {!register && (
            <div className="mb-6">
              <p className="mb-2 text-sm text-muted">
                Just looking? Tap a demo account to fill the form.
              </p>
              <div className="flex flex-wrap gap-2">
                {demos.map(([label, id]) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={form.email === `${id}@campus.test`}
                    onClick={() =>
                      setForm({ name: '', email: `${id}@campus.test`, password: 'Demo@1234' })
                    }
                    className={`min-h-11 rounded-full px-5 font-semibold transition-transform active:scale-[0.96] ${form.email === `${id}@campus.test` ? 'bg-electric text-white' : 'bg-haze'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          )}
          {register && (
            <p className="mb-4 font-semibold">
              Use your campus email.
              <Info label="the campus email" more="many-accounts">
                Booking limits count per account, so each account has to be one real person from
                this campus. We may send a code to the address to check that it is yours. The demo
                accounts on the sign-in page need no code.
              </Info>
            </p>
          )}
          <form onSubmit={submit} className="space-y-4">
            {fields.map((f, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: duration.sheet, ease: outExpo, delay: 0.06 * (i + 1) }}
              >
                {f}
              </motion.div>
            ))}
            <Problem error={error} />
            {step === 'done' ? (
              <motion.div
                role="status"
                aria-label="Signed in"
                initial={{ scale: 0.6 }}
                animate={{ scale: 1 }}
                className="mx-auto grid size-14 place-items-center rounded-full bg-aqua text-void"
              >
                <Check size={28} weight="bold" aria-hidden />
              </motion.div>
            ) : (
              <Button
                type="submit"
                pending={step === 'pending'}
                className="min-h-14 w-full text-xl"
              >
                {register ? 'Create account' : 'Sign in'}
              </Button>
            )}
          </form>
          <p className="mt-5">
            <Link
              className="inline-block min-h-11 py-2 font-semibold text-electric underline underline-offset-4"
              to={register ? '/login' : '/register'}
              state={{ from }}
            >
              {register ? 'I already have an account' : 'Create an account'}
            </Link>
          </p>
        </motion.div>
      </main>
    </motion.div>
  );
}
