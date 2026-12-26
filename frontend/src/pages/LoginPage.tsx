import React, { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { LoginFormValues, loginSchema } from '../features/validationSchemas';
import { AuthLayout } from '../layouts/AuthLayout';
import { loginApi } from '../services/authService';
import { setCredentials } from '../store/authSlice';
import { useAppDispatch } from '../store/hooks';
import { addToast } from '../store/uiSlice';
import { getErrorMessage } from '../utils/error';

export const LoginPage: React.FC = () => {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginFormValues) => {
    setServerError(null);
    try {
      const data = await loginApi(values);
      dispatch(setCredentials(data));
      dispatch(addToast({ variant: 'success', message: `Welcome back, ${data.user.name}!` }));
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setServerError(getErrorMessage(err, 'Invalid email or password.'));
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to track your balance and expenses">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {serverError && (
          <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{serverError}</span>
          </div>
        )}

        <Input
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftAdornment={<Mail className="w-4 h-4" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="current-password"
          placeholder="Enter your password"
          leftAdornment={<Lock className="w-4 h-4" />}
          rightAdornment={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 transition-colors"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          }
          error={errors.password?.message}
          {...register('password')}
        />

        <div className="pt-1">
          <Button type="submit" fullWidth size="lg" isLoading={isSubmitting}>
            Sign In
          </Button>
        </div>

        <p className="text-center text-sm text-slate-500 pt-2">
          New to MoneyFlow?{' '}
          <Link to="/register" className="font-semibold text-navy-800 hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
};
