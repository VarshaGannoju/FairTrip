import { useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { Compass, Eye, EyeOff } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { getApiErrorMessage } from '../api/client';
import { ErrorBanner } from '../components/ErrorBanner';
import { Button, Card, Input } from '../components/ui';
import { useAuth } from '../context/AuthContext';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required')
});

type LoginForm = z.infer<typeof loginSchema>;

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);

  const from = (location.state as { from?: string } | null)?.from || '/dashboard';

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting }
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema)
  });

  const onSubmit = async (values: LoginForm) => {
    setServerError(null);
    try {
      await login(values);
      navigate(from, { replace: true });
    } catch (err) {
      setServerError(getApiErrorMessage(err, 'Login failed'));
    }
  };

  return (
    <div className="mx-auto max-w-md py-6 sm:py-12">
      <Card padding="lg" className="space-y-5">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-700 text-white">
            <Compass className="h-5 w-5" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">Log in to TripSplit</h1>
          <p className="mt-1 text-sm text-slate-500">
            Fair trip planning and expense splitting for every travel crew.
          </p>
        </div>

        <ErrorBanner message={serverError} />

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <Input
            label="Password"
            type={showPassword ? 'text' : 'password'}
            placeholder="••••••••"
            error={errors.password?.message}
            rightElement={
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="rounded p-1 text-slate-400 hover:text-slate-700"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
            {...register('password')}
          />

          <Button type="submit" loading={isSubmitting} className="w-full">
            {isSubmitting ? 'Logging in...' : 'Log In'}
          </Button>
        </form>

        <div className="border-t border-slate-100 pt-3 text-center">
          <button
            type="button"
            onClick={() => {
              setValue('email', 'demo@tripsplit.dev');
              setValue('password', 'Demo@1234');
            }}
            className="text-xs font-medium text-brand-700 underline underline-offset-2 hover:text-brand-800"
          >
            
          </button>
        </div>

        <p className="text-center text-sm text-slate-600">
          Don&apos;t have an account?{' '}
          <Link
            to="/register"
            state={{ from }}
            className="font-semibold text-brand-700 hover:underline"
          >
            Sign up
          </Link>
        </p>
      </Card>
    </div>
  );
}
