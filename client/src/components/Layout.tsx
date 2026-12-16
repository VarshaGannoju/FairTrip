import type { ReactNode } from 'react';
import { Compass, LogOut, Map, User as UserIcon } from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Avatar, Button } from './ui';

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-canvas text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link
              to={user ? '/dashboard' : '/'}
              className="inline-flex items-center gap-2 text-base font-bold tracking-tight text-slate-900"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-700 text-white">
                <Compass className="h-4 w-4" />
              </span>
              <span>TripSplit</span>
            </Link>

            {user && (
              <nav aria-label="Primary" className="hidden items-center gap-1 text-sm sm:flex">
                <Link
                  to="/dashboard"
                  className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                    location.pathname === '/dashboard'
                      ? 'bg-brand-50 text-brand-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  My Trips
                </Link>
                <Link
                  to="/profile"
                  className={`rounded-lg px-3 py-1.5 font-medium transition-colors ${
                    location.pathname === '/profile'
                      ? 'bg-brand-50 text-brand-800'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  Profile & UPI
                </Link>
              </nav>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-sm">
            {user ? (
              <>
                <Link
                  to="/profile"
                  className="hidden items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-100 sm:inline-flex"
                >
                  <Avatar name={user.name} size="sm" />
                  <span className="font-medium text-slate-700">{user.name}</span>
                </Link>
                <Button variant="secondary" size="sm" onClick={handleLogout}>
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Log out</span>
                </Button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-lg px-3 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                >
                  Log in
                </Link>
                <Link to="/register">
                  <Button size="sm">Sign up</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-6 pb-24 sm:px-6 sm:pb-10">{children}</main>

      {user && (
        <nav
          aria-label="Mobile navigation"
          className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur sm:hidden"
        >
          <div className="grid grid-cols-2">
            <Link
              to="/dashboard"
              className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                location.pathname.startsWith('/dashboard') || location.pathname.startsWith('/trips')
                  ? 'text-brand-700'
                  : 'text-slate-500'
              }`}
            >
              <Map className="h-4 w-4" />
              <span>My Trips</span>
            </Link>
            <Link
              to="/profile"
              className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${
                location.pathname === '/profile' ? 'text-brand-700' : 'text-slate-500'
              }`}
            >
              <UserIcon className="h-4 w-4" />
              <span>Profile & UPI</span>
            </Link>
          </div>
        </nav>
      )}
    </div>
  );
}
