import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, School, ShieldCheck } from 'lucide-react';
import { Button } from '../primitives/Button';
import { auth, authFetch, signInWithGoogle } from '../../lib/firebase';
import { useAppStore } from '../../stores/appStore';
import { assetUrl } from '../../lib/urls';

export function Login() {
  const navigate = useNavigate();
  const { setUser, setSchool, setPhotoUrl } = useAppStore();
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setIsLoading(true);
    try {
      await signInWithGoogle();
      setPhotoUrl(auth.currentUser?.photoURL ?? null);
      const res = await authFetch('/api/me');
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Could not load your account profile.');
      }
      const data = await res.json();
      setUser(data.user);
      setSchool(data.school ?? null);
      navigate(data.school ? '/' : '/register');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign-in failed. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface flex items-center justify-center p-6">
      <div className="max-w-md w-full">
        {/* Branding */}
        <div className="text-center mb-8 animate-fade-in">
          <Link to="/" className="inline-flex items-center gap-3 group mb-6">
            <img
              src={assetUrl('favicon.svg')}
              alt="Kganya-Edu-Bridge"
              className="w-11 h-11 rounded-xl shadow-sm transition-transform group-hover:scale-105"
            />
            <span className="text-xl font-serif font-bold tracking-tight text-primary">
              Kganya-Edu-Bridge
            </span>
          </Link>
          <h1 className="text-3xl font-serif font-bold text-primary mb-2">Welcome Back</h1>
          <p className="text-on-surface-variant text-sm">
            Sign in to access shared teaching resources, tutoring sessions, and school reports.
          </p>
        </div>

        <div className="bg-white p-8 rounded-2xl shadow-ambient border border-primary/[0.06] animate-scale-in">
          <div className="space-y-5">
            {error && (
              <div className="bg-red-50 border border-red-200 text-red-800 p-3.5 rounded-xl text-sm text-center">
                {error}
              </div>
            )}

            <Button
              type="button"
              size="lg"
              variant="secondary"
              isLoading={isLoading}
              onClick={handleGoogleSignIn}
              className="w-full btn-primary-editorial h-12 text-sm font-semibold flex items-center justify-center gap-3 group"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="currentColor"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="currentColor"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                />
                <path
                  fill="currentColor"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                />
              </svg>
              Continue with Google
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
            </Button>

            <div className="flex items-center justify-center gap-2 text-xs text-on-surface-variant pt-1">
              <ShieldCheck className="w-4 h-4 text-secondary" />
              <span>Protected with Google Sign-In</span>
            </div>
          </div>

          <div className="mt-7 pt-6 border-t border-outline-variant">
            <Link
              to="/register"
              className="flex items-center justify-between group p-3 rounded-xl hover:bg-surface transition-colors"
            >
              <div className="flex items-center gap-3">
                <School className="w-5 h-5 text-secondary" />
                <span className="text-sm font-medium text-primary">
                  New school? Register your school
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-secondary transition-transform group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>

        <div className="text-center mt-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm text-on-surface-variant hover:text-primary transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
