import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { motion } from 'framer-motion';
import { ArrowRight, Lock, Mail, Microscope, UserRound } from 'lucide-react';
import { AuthLayout } from '../components/layout/AuthLayout';
import { Button } from '../components/ui/Button';
import { Field } from '../components/ui/Field';
import { GlassCard } from '../components/ui/GlassCard';
import { useAuth } from '../hooks/useAuth';
import { homeFor } from '../routes/ProtectedRoute';
import { USE_MOCK } from '../services/api';
import { DEMO_RESEARCHER, DEMO_REVIEWER } from '../services/mock/db';
import { errorMessage } from '../services/errors';

export const loginSchema = z.object({
  email: z.string().min(1, 'Enter your email').email('Enter a valid email address'),
  password: z.string().min(1, 'Enter your password'),
});
type Values = z.infer<typeof loginSchema>;

export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  const from = (loc.state as { from?: string } | null)?.from;
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(loginSchema) });

  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (v: Values) => {
    setError('');
    try {
      const u = await login(v.email, v.password);
      navigate(from ?? homeFor(u.role), { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    }
  };

  const demo = (c: { email: string; password: string }) => submit(c);

  return (
    <AuthLayout>
      <GlassCard strong className="p-7 sm:p-8" spotlight={false}>
        <div className="mb-7">
          <h1 className="text-3xl font-semibold tracking-tight">Sign in to CellScope</h1>
          <p className="mt-2 text-sm text-muted-foreground">{USE_MOCK ? 'Use your account, or open a demo workspace.' : 'Sign in to your research workspace.'}</p>
        </div>

        <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
          <Field label="Email" type="email" autoComplete="email" placeholder="you@lab.edu" icon={<Mail className="h-4 w-4" />} error={errors.email?.message} {...register('email')} />
          <Field label="Password" type="password" autoComplete="current-password" placeholder="••••••••" icon={<Lock className="h-4 w-4" />} error={errors.password?.message} {...register('password')} />
          {error && (
            <motion.p role="alert" initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-800">
              {error}
            </motion.p>
          )}
          <Button type="submit" variant="primary" size="lg" className="w-full" icon={<ArrowRight className="h-4 w-4" />} loading={isSubmitting}>
            Continue
          </Button>
        </form>

        {USE_MOCK && <><div className="my-6 flex items-center gap-3 text-[10px] uppercase tracking-[0.18em] text-muted-foreground/80">
          <span className="h-px flex-1 bg-border" /> demo accounts <span className="h-px flex-1 bg-border" />
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Button type="button" icon={<Microscope className="h-4 w-4" />} onClick={() => demo(DEMO_RESEARCHER)}>
            Researcher demo
          </Button>
          <Button type="button" icon={<UserRound className="h-4 w-4" />} onClick={() => demo(DEMO_REVIEWER)}>
            Reviewer demo
          </Button>
        </div></>}
        <p className="mt-6 text-center text-sm text-muted-foreground">
          New here?{' '}
          <Link to="/register" className="font-medium text-primary underline underline-offset-4 hover:text-primary/80">
            Create an account
          </Link>
        </p>
      </GlassCard>
    </AuthLayout>
  );
}
