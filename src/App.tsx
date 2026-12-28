import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, lazy, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { getCurrentProfile } from './lib/supabaseApi';
import { syncToServer } from './lib/offlineDB';
import { useAppStore } from './stores/appStore';
import { Layout } from './components/patterns/Layout';
import { ToastProvider } from './components/primitives/Toast';

const Home = lazy(() => import('./components/features/Home').then((m) => ({ default: m.Home })));
const SchoolRegister = lazy(() =>
  import('./components/features/SchoolRegister').then((m) => ({ default: m.SchoolRegister })),
);
const Login = lazy(() => import('./components/features/Login').then((m) => ({ default: m.Login })));
const Dashboard = lazy(() =>
  import('./components/features/Dashboard').then((m) => ({ default: m.Dashboard })),
);
const Resources = lazy(() =>
  import('./components/features/Resources').then((m) => ({ default: m.Resources })),
);
const Tutoring = lazy(() =>
  import('./components/features/Tutoring').then((m) => ({ default: m.Tutoring })),
);
const Partnerships = lazy(() =>
  import('./components/features/Partnerships').then((m) => ({ default: m.Partnerships })),
);
const Reports = lazy(() =>
  import('./components/features/Reports').then((m) => ({ default: m.Reports })),
);
const Profile = lazy(() =>
  import('./components/features/Profile').then((m) => ({ default: m.Profile })),
);
const AuditLogs = lazy(() =>
  import('./components/features/AuditLogs').then((m) => ({ default: m.AuditLogs })),
);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
});

function PageLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center">
      <div className="w-8 h-8 border-4 border-secondary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function AppContent() {
  const navigate = useNavigate();
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const setUser = useAppStore((s) => s.setUser);
  const setSchool = useAppStore((s) => s.setSchool);
  const setPhotoUrl = useAppStore((s) => s.setPhotoUrl);
  const logout = useAppStore((s) => s.logout);
  const setOffline = useAppStore((s) => s.setOffline);
  const [isOnline, setIsOnline] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      logout();
      queryClient.clear();
      setAuthInitialized(true);
      return;
    }

    let cancelled = false;

    const applySession = async (session: Session | null) => {
      if (cancelled) return;

      if (!session?.user) {
        logout();
        queryClient.clear();
        setAuthInitialized(true);
        return;
      }

      const meta = session.user.user_metadata ?? {};
      const avatar =
        typeof meta.avatar_url === 'string'
          ? meta.avatar_url
          : typeof meta.picture === 'string'
            ? meta.picture
            : null;
      setPhotoUrl(avatar);

      try {
        const data = await getCurrentProfile();
        if (!cancelled && data.user) {
          setUser(data.user);
          setSchool(data.school ?? null);
          if (!data.school && sessionStorage.getItem('kganya_school_register_draft')) {
            navigate('/register', { replace: true });
          }
        }
        if (navigator.onLine) {
          const result = await syncToServer();
          if (result.synced > 0) {
            queryClient.invalidateQueries();
          }
        }
      } catch (err) {
        console.error('Failed to sync authenticated user profile:', err);
      } finally {
        if (!cancelled) {
          setAuthInitialized(true);
        }
      }
    };

    supabase.auth.getSession().then(({ data }) => {
      applySession(data.session);
    });

    const { data: subscriptionData } = supabase.auth.onAuthStateChange((_event, session) => {
      applySession(session);
    });

    return () => {
      cancelled = true;
      subscriptionData.subscription.unsubscribe();
    };
  }, [setUser, setSchool, setPhotoUrl, logout, navigate]);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setOffline(false);
      if (isSupabaseConfigured && supabase) {
        const { data } = await supabase.auth.getSession();
        if (data.session) {
          const result = await syncToServer();
          if (result.synced > 0) {
            queryClient.invalidateQueries();
          }
        }
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      setOffline(true);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    setIsOnline(navigator.onLine);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [setOffline]);

  if (!authInitialized) {
    return (
      <div className="min-h-screen bg-surface flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-secondary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface">
      {!isOnline && (
        <div className="bg-amber-600 text-white px-4 py-2 text-center text-sm font-medium">
          You are offline. Changes are queued locally and will sync automatically when you reconnect.
        </div>
      )}
      <Suspense fallback={<PageLoader />}>
        {isAuthenticated ? (
          <Layout>
            <Routes>
              <Route path="/" element={<Dashboard />} />
              <Route path="/resources" element={<Resources />} />
              <Route path="/tutoring" element={<Tutoring />} />
              <Route path="/exchange" element={<Partnerships />} />
              <Route path="/reports" element={<Reports />} />
              <Route path="/audit-logs" element={<AuditLogs />} />
              <Route path="/profile" element={<Profile />} />
              <Route path="/register" element={<SchoolRegister />} />
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        ) : (
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/register" element={<SchoolRegister />} />
            <Route path="/login" element={<Login />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        )}
      </Suspense>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <AppContent />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

export default App;