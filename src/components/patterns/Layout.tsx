import { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Award, BarChart3, BookOpen, Users, LayoutDashboard, LogOut, ShieldCheck } from 'lucide-react';
import { useAppStore } from '../../stores/appStore';
import { signOutSupabase } from '../../lib/supabase';
import { UserAvatar } from '../primitives/UserAvatar';
import { assetUrl } from '../../lib/urls';

interface LayoutProps {
  children: ReactNode;
}

const navItems = [
  { path: '/', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { path: '/resources', label: 'Resources', mobileLabel: 'Library', icon: BookOpen },
  { path: '/tutoring', label: 'Tutoring', mobileLabel: 'Tutoring', icon: Users },
  { path: '/exchange', label: 'Exchange', mobileLabel: 'Exchange', icon: Award },
  { path: '/reports', label: 'Reports', mobileLabel: 'Reports', icon: BarChart3 },
];

export function Layout({ children }: LayoutProps) {
  const location = useLocation();
  const { user, school, photoUrl, logout } = useAppStore();
  const isProfileActive = location.pathname === '/profile';
  const desktopNavItems =
    user?.role === 'admin'
      ? [...navItems, { path: '/audit-logs', label: 'Audit Logs', mobileLabel: 'Logs', icon: ShieldCheck }]
      : navItems;

  const handleLogout = async () => {
    await signOutSupabase().catch(() => {});
    logout();
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Sticky Top Header */}
      <header className="sticky top-0 inset-x-0 z-40 bg-white/90 backdrop-blur-md border-b border-primary/[0.08] no-print">
        <div className="max-w-7xl mx-auto px-4 md:px-6 h-16 flex items-center justify-between gap-6">
          {/* Brand */}
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <img
              src={assetUrl('favicon.svg')}
              alt="Kganya-Edu-Bridge"
              className="w-9 h-9 rounded-lg shadow-sm transition-transform group-hover:scale-105"
            />
            <span className="text-lg font-serif font-bold tracking-tight text-primary whitespace-nowrap shrink-0">
              Kganya
            </span>
          </Link>

          {/* Desktop Navigation — clean typography with bottom active bar */}
          <nav aria-label="Primary navigation" className="hidden md:flex items-center gap-6 h-full">
            {desktopNavItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`relative h-full inline-flex items-center text-sm font-medium whitespace-nowrap shrink-0 transition-colors ${
                    isActive
                      ? 'text-primary font-semibold'
                      : 'text-on-surface-variant hover:text-primary'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute bottom-0 inset-x-0 h-0.5 bg-secondary rounded-t-full"
                    />
                  )}
                </Link>
              );
            })}
          </nav>

          {/* Account Controls */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <Link
              to="/profile"
              title={user ? `${user.first_name} ${user.last_name}` : 'My Profile'}
              className="flex items-center gap-2.5 group rounded-full pr-1 sm:pr-2 py-1 transition-colors hover:bg-surface-container"
            >
              <UserAvatar
                photoUrl={photoUrl}
                firstName={user?.first_name}
                lastName={user?.last_name}
                email={user?.email}
                size="sm"
                active={isProfileActive}
              />
              <span className="hidden sm:block text-left leading-tight max-w-[140px]">
                <span className="block text-sm font-semibold text-primary truncate">
                  {user?.first_name || 'Profile'}
                </span>
                <span className="block text-xs text-on-surface-variant truncate">
                  {school?.name || 'Add school'}
                </span>
              </span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="p-2 text-on-surface-variant hover:text-primary hover:bg-surface-container rounded-lg transition-colors cursor-pointer"
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="w-4 h-4 sm:w-5 sm:h-5" />
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 py-7 pb-24 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-primary/[0.08] no-print"
      >
        <div className="grid grid-cols-5 h-16 max-w-lg mx-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={`relative flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  isActive
                    ? 'text-secondary font-semibold'
                    : 'text-on-surface-variant hover:text-primary'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 inset-x-4 h-0.5 bg-secondary rounded-b-full"
                  />
                )}
                <Icon className="w-5 h-5" />
                <span className="truncate">{item.mobileLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}