import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../lib/api';
import { Alert, Spinner } from '../components/UI';
import { IconLock, IconShield, LogoMark } from '../components/Icons';

const demoAccounts = [
  { label: 'Customer · Alice', email: 'alice@example.com', password: 'Alice!2026' },
  { label: 'Customer · Bob', email: 'bob@example.com', password: 'Bob!2026' },
  { label: 'Admin Back-Office', email: 'admin@apextrust.local', password: 'Admin!2026' },
];

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const user = await login(email, password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to sign in. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const quickFill = (account: (typeof demoAccounts)[number]) => {
    setEmail(account.email);
    setPassword(account.password);
    setError(null);
  };

  return (
    <div className="flex min-h-screen">
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-navy-950 p-12 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(600px circle at 20% 20%, rgba(16,185,129,0.25), transparent 45%), radial-gradient(700px circle at 80% 70%, rgba(53,92,132,0.55), transparent 50%)',
          }}
        />
        <div className="relative flex items-center gap-3">
          <LogoMark className="h-11 w-11" />
          <div>
            <p className="text-lg font-bold tracking-tight">ApexTrust</p>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-navy-300">Commercial Bank</p>
          </div>
        </div>

        <div className="relative max-w-md">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Enterprise banking, built for modern commerce.
          </h1>
          <p className="mt-4 text-base leading-relaxed text-navy-200">
            Manage multi-currency accounts, originate domestic and international wires, and monitor every
            transaction from a single secure treasury workspace.
          </p>
          <div className="mt-8 grid grid-cols-2 gap-4">
            {[
              ['$4.2B+', 'Assets under administration'],
              ['99.99%', 'Platform availability'],
              ['FDIC', 'Member institution'],
              ['SOC 2', 'Type II certified'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-xl border border-white/10 bg-white/5 p-4">
                <p className="text-xl font-bold text-accent-300">{value}</p>
                <p className="mt-1 text-xs text-navy-200">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-navy-400">
          © 2026 ApexTrust Commercial Bank, N.A. · Training lab environment
        </p>
      </div>

      <div className="flex w-full items-center justify-center bg-slate-50 px-6 py-12 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <LogoMark className="h-10 w-10" />
            <div>
              <p className="text-base font-bold text-slate-900">ApexTrust</p>
              <p className="text-[11px] font-medium uppercase tracking-widest text-slate-500">Commercial Bank</p>
            </div>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">Sign in to your account</h2>
            <p className="mt-1 text-sm text-slate-500">Enter your credentials to access the banking portal.</p>
          </div>

          {error && (
            <div className="mb-4">
              <Alert variant="error" onClose={() => setError(null)}>
                {error}
              </Alert>
            </div>
          )}

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="label" htmlFor="email">
                Email address
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="input"
                placeholder="you@company.com"
              />
            </div>
            <div>
              <div className="flex items-center justify-between">
                <label className="label" htmlFor="password">
                  Password
                </label>
                <span className="mb-1.5 text-xs font-medium text-navy-600">Forgot password?</span>
              </div>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="input"
                placeholder="••••••••••"
              />
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full">
              {loading ? (
                <>
                  <Spinner className="h-4 w-4" /> Signing in…
                </>
              ) : (
                <>
                  <IconLock className="h-4 w-4" /> Sign in securely
                </>
              )}
            </button>
          </form>

          <p className="mt-5 text-center text-sm text-slate-500">
            New to ApexTrust?{' '}
            <Link to="/register" className="font-semibold text-navy-700 hover:text-navy-900">
              Open an account
            </Link>
          </p>

          <div className="mt-8 rounded-xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <IconShield className="h-4 w-4 text-accent-600" />
              Training lab demo accounts
            </div>
            <div className="space-y-2">
              {demoAccounts.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => quickFill(account)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs transition hover:border-navy-300 hover:bg-navy-50"
                >
                  <span>
                    <span className="block font-semibold text-slate-800">{account.label}</span>
                    <span className="text-slate-500">{account.email}</span>
                  </span>
                  <span className="font-mono text-[11px] text-slate-400">{account.password}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
