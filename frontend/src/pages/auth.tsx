import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Columns3 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { useAuth } from '@/auth/AuthContext';
import { Button, ErrorBanner, Field, Input, Select, Spinner } from '@/components/ui';
import { api } from '@/lib/api';
import { SECTORS } from '@/lib/career';
import { ORG_ROLES, ROLE_LABEL } from '@/lib/constants';
import { SAMPLE_ORGS } from '@/lib/standalone-api';
import type { Role, Session } from '@/lib/types';

const password = z
  .string()
  .min(10, 'Use at least 10 characters')
  .max(128)
  .regex(/[A-Za-z]/, 'Include at least one letter')
  .regex(/\d/, 'Include at least one number');

function AuthLayout({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="flex min-h-full items-center justify-center bg-bg px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <span aria-hidden className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-fg">
            <Columns3 className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-wide">PROJECTFLOW</span>
        </div>
        <div className="rounded-xl border border-border bg-surface p-6 shadow-3d">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-5">{children}</div>
        </div>
        {footer && <p className="mt-4 text-center text-sm text-muted">{footer}</p>}
      </div>
    </main>
  );
}

// ------------------------------------------------------------- UI-001 Login & Sign Up
const loginSchema = z.object({ email: z.string().email('Enter a valid e-mail address'), password: z.string().min(1, 'Enter your password') });
const registerSchema = z.object({
  name: z.string().min(2, 'Enter your full name'),
  email: z.string().email('Enter a valid e-mail address'),
  password: z.string().min(6, 'Use at least 6 characters'),
  role: z.enum(['ORG_ADMIN', 'PROJECT_MANAGER', 'TEAM_LEAD', 'MEMBER', 'VIEWER']),
  organizationId: z.string().min(1),
  organizationName: z.string().optional(),
  sector: z.string().min(1),
});

export function LoginPage() {
  const { signIn, signUp, user, status } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [error, setError] = useState<unknown>(null);
  const form = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });
  const regForm = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'MEMBER', organizationId: SAMPLE_ORGS[0].id, sector: 'IT' },
  });
  const selectedOrg = regForm.watch('organizationId');

  if (status === 'loading') return <Spinner />;
  if (user) return <Navigate to={from ?? (user.role === 'SUPER_ADMIN' ? '/organizations' : '/dashboard')} replace />;

  const submit = form.handleSubmit(async (v) => {
    setError(null);
    try {
      const u = await signIn(v.email, v.password);
      navigate(from ?? (u.role === 'SUPER_ADMIN' ? '/organizations' : '/dashboard'), { replace: true });
    } catch (e) {
      setError(e);
    }
  });

  const submitRegister = regForm.handleSubmit(async (v) => {
    setError(null);
    try {
      const u = await signUp({
        name: v.name,
        email: v.email,
        password: v.password,
        role: v.role as Role,
        organizationId: v.organizationId === '__new__' ? undefined : v.organizationId,
        organizationName: v.organizationId === '__new__' ? v.organizationName : undefined,
        sector: v.sector,
      });
      navigate(u.role === 'MEMBER' ? '/career/hub' : '/dashboard', { replace: true });
    } catch (e) {
      setError(e);
    }
  });

  return (
    <AuthLayout
      title={mode === 'login' ? 'Sign in' : 'Create account'}
      subtitle={mode === 'login' ? 'Welcome back. Enter your account details.' : 'Create your ProjectFlow & Career Studio account.'}
    >
      <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
        <button
          type="button"
          onClick={() => { setMode('login'); setError(null); }}
          className={`rounded-md py-1.5 text-sm font-medium transition-colors ${mode === 'login' ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg'}`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => { setMode('register'); setError(null); }}
          className={`rounded-md py-1.5 text-sm font-medium transition-colors ${mode === 'register' ? 'bg-surface text-fg shadow-sm' : 'text-muted hover:text-fg'}`}
        >
          Sign up
        </button>
      </div>

      {mode === 'login' ? (
        <form onSubmit={submit} noValidate className="space-y-4">
          <ErrorBanner error={error} />
          <Field label="E-mail" error={form.formState.errors.email?.message} required>
            {(p) => <Input type="email" autoComplete="username" autoFocus {...p} {...form.register('email')} />}
          </Field>
          <Field label="Password" error={form.formState.errors.password?.message} required>
            {(p) => <Input type="password" autoComplete="current-password" {...p} {...form.register('password')} />}
          </Field>
          <Button type="submit" className="w-full" loading={form.formState.isSubmitting}>
            Sign in
          </Button>
          <p className="flex items-center justify-between text-sm">
            <Link to="/" className="text-muted hover:text-fg hover:underline">
              ← Back to home
            </Link>
            <Link to="/forgot-password" className="text-primary hover:underline">
              Forgot your password?
            </Link>
          </p>
        </form>
      ) : (
        <form onSubmit={submitRegister} noValidate className="space-y-4">
          <ErrorBanner error={error} />
          <Field label="Full name" error={regForm.formState.errors.name?.message} required>
            {(p) => <Input type="text" autoComplete="name" autoFocus {...p} {...regForm.register('name')} />}
          </Field>
          <Field label="E-mail" error={regForm.formState.errors.email?.message} required>
            {(p) => <Input type="email" autoComplete="email" {...p} {...regForm.register('email')} />}
          </Field>
          <Field label="Password" error={regForm.formState.errors.password?.message} required>
            {(p) => <Input type="password" autoComplete="new-password" {...p} {...regForm.register('password')} />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Account role" required>
              {(p) => (
                <Select {...p} {...regForm.register('role')}>
                  {ORG_ROLES.map((r) => (
                    <option key={r} value={r}>{ROLE_LABEL[r]}</option>
                  ))}
                </Select>
              )}
            </Field>
            <Field label="Industry sector" required>
              {(p) => (
                <Select {...p} {...regForm.register('sector')}>
                  {SECTORS.map((s) => (
                    <option key={s} value={s}>{s}</option>
                  ))}
                </Select>
              )}
            </Field>
          </div>
          <Field label="Organization / Company" required>
            {(p) => (
              <Select {...p} {...regForm.register('organizationId')}>
                {SAMPLE_ORGS.map((o) => (
                  <option key={o.id} value={o.id}>{o.name}</option>
                ))}
                <option value="__new__">+ Create new organization…</option>
              </Select>
            )}
          </Field>
          {selectedOrg === '__new__' && (
            <Field label="New organization name" required>
              {(p) => <Input {...p} placeholder="e.g. Acme Tech Pvt Ltd" {...regForm.register('organizationName')} />}
            </Field>
          )}
          <Button type="submit" className="w-full" loading={regForm.formState.isSubmitting}>
            Create account
          </Button>
          <p className="text-center text-sm">
            <Link to="/" className="text-muted hover:text-fg hover:underline">
              ← Back to home
            </Link>
          </p>
        </form>
      )}
    </AuthLayout>
  );
}

// ------------------------------------------------- UI-002 Forgot password
export function ForgotPasswordPage() {
  const [sent, setSent] = useState(false);
  const form = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: z.string().email('Enter a valid e-mail address') })) });
  const m = useMutation({
    mutationFn: (email: string) => api('/auth/forgot-password', { method: 'POST', body: { email }, auth: false }),
    onSuccess: () => setSent(true),
  });
  return (
    <AuthLayout
      title="Reset your password"
      subtitle="We will e-mail you a link that is valid for one hour."
      footer={
        <Link to="/login" className="text-primary hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <p role="status" className="rounded-md bg-ok-soft px-3 py-2 text-sm text-ok">
          If an account exists for that e-mail address, a reset link is on its way.
        </p>
      ) : (
        <form onSubmit={form.handleSubmit((v) => m.mutate(v.email))} noValidate className="space-y-4">
          <ErrorBanner error={m.error} />
          <Field label="E-mail" error={form.formState.errors.email?.message} required>
            {(p) => <Input type="email" autoComplete="email" autoFocus {...p} {...form.register('email')} />}
          </Field>
          <Button type="submit" className="w-full" loading={m.isPending}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthLayout>
  );
}

// -------------------------------------------------------- Reset password
const resetSchema = z.object({ password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const form = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  const m = useMutation({
    mutationFn: (v: z.infer<typeof resetSchema>) => api('/auth/reset-password', { method: 'POST', body: { token, password: v.password }, auth: false }),
    onSuccess: () => navigate('/login', { replace: true }),
  });
  if (!token) return <AuthLayout title="Invalid link" subtitle="This password reset link is missing its token. Request a new one." footer={<Link to="/forgot-password" className="text-primary hover:underline">Request a new link</Link>}>{null}</AuthLayout>;
  return (
    <AuthLayout title="Choose a new password" subtitle="10+ characters with at least one letter and one number.">
      <form onSubmit={form.handleSubmit((v) => m.mutate(v))} noValidate className="space-y-4">
        <ErrorBanner error={m.error} />
        <Field label="New password" error={form.formState.errors.password?.message} required>
          {(p) => <Input type="password" autoComplete="new-password" autoFocus {...p} {...form.register('password')} />}
        </Field>
        <Field label="Confirm password" error={form.formState.errors.confirm?.message} required>
          {(p) => <Input type="password" autoComplete="new-password" {...p} {...form.register('confirm')} />}
        </Field>
        <Button type="submit" className="w-full" loading={m.isPending}>
          Update password
        </Button>
      </form>
    </AuthLayout>
  );
}

// ---------------------------------------------- Accept invitation (Workflow A)
const inviteSchema = z.object({ name: z.string().min(1, 'Enter your name').max(100), password, confirm: z.string() }).refine((v) => v.password === v.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { adopt } = useAuth();
  const navigate = useNavigate();
  const info = useQuery({
    queryKey: ['invitation', token],
    queryFn: () => api<{ email: string; name: string; organizationName: string }>(`/auth/invitations/${encodeURIComponent(token)}`, { auth: false }),
    enabled: !!token,
    retry: false,
  });
  const form = useForm<z.infer<typeof inviteSchema>>({ resolver: zodResolver(inviteSchema), values: { name: info.data?.name ?? '', password: '', confirm: '' } });
  const m = useMutation({
    mutationFn: (v: z.infer<typeof inviteSchema>) => api<Session>('/auth/accept-invite', { method: 'POST', body: { token, name: v.name, password: v.password }, auth: false }),
    onSuccess: (s) => {
      adopt(s);
      navigate(s.user.role === 'ORG_ADMIN' ? '/settings' : '/dashboard', { replace: true });
    },
  });

  if (!token || info.isError) {
    return (
      <AuthLayout title="Invitation not valid" subtitle="This invitation link is invalid or has expired. Ask your administrator to send a new one." footer={<Link to="/login" className="text-primary hover:underline">Go to sign in</Link>}>
        {null}
      </AuthLayout>
    );
  }
  if (info.isLoading) return <Spinner />;
  return (
    <AuthLayout title={`Join ${info.data!.organizationName}`} subtitle={`Set a password for ${info.data!.email} to activate your account.`}>
      <form onSubmit={form.handleSubmit((v) => m.mutate(v))} noValidate className="space-y-4">
        <ErrorBanner error={m.error} />
        <Field label="Your name" error={form.formState.errors.name?.message} required>
          {(p) => <Input autoComplete="name" {...p} {...form.register('name')} />}
        </Field>
        <Field label="Password" hint="10+ characters with at least one letter and one number." error={form.formState.errors.password?.message} required>
          {(p) => <Input type="password" autoComplete="new-password" {...p} {...form.register('password')} />}
        </Field>
        <Field label="Confirm password" error={form.formState.errors.confirm?.message} required>
          {(p) => <Input type="password" autoComplete="new-password" {...p} {...form.register('confirm')} />}
        </Field>
        <Button type="submit" className="w-full" loading={m.isPending}>
          Activate account
        </Button>
      </form>
    </AuthLayout>
  );
}
