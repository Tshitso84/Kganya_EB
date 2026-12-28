import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense, lazy, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth, authFetch } from './lib/firebase';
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
  const isAuthenticated = useAppStore((s) => s.isAuthenticated);
  const setUser = useAppStore((s) => s.setUser);
  const setSchool = useAppStore((s) => s.setSchool);
  const setPhotoUrl = useAppStore((s) => s.setPhotoUrl);
  const logout = useAppStore((s) => s.logout);
  const setOffline = useAppStore((s) => s.setOffline);
  const [isOnline, setIsOnline] = useState(true);
  const [authInitialized, setAuthInitialized] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        logout();
        queryClient.clear();
        setAuthInitialized(true);
        return;
      }

      setPhotoUrl(firebaseUser.photoURL ?? null);

      try {
        const res = await authFetch('/api/me');
        if (res.ok) {
          const data = await res.json();
          if (data.user) {
            setUser(data.user);
            setSchool(data.school ?? null);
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
        setAuthInitialized(true);
      }
    });

    return () => unsubscribe();
  }, [setUser, setSchool, setPhotoUrl, logout]);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setOffline(false);
      if (auth.currentUser) {
        const result = await syncToServer();
        if (result.synced > 0) {
          queryClient.invalidateQueries();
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