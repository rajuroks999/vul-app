import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { initials } from '../lib/format';
import {
  IconBell,
  IconDashboard,
  IconGlobe,
  IconLogout,
  IconMenu,
  IconShield,
  IconTicket,
  IconTransactions,
  IconTransfer,
  IconUser,
  IconUsers,
  IconWallet,
  IconX,
  LogoMark,
} from './Icons';

interface NavItem {
  to: string;
  label: string;
  icon: (props: { className?: string }) => JSX.Element;
  end?: boolean;
}

const customerNav: NavItem[] = [
  { to: '/dashboard', label: 'Overview', icon: IconDashboard, end: true },
  { to: '/accounts', label: 'Accounts', icon: IconWallet },
  { to: '/transactions', label: 'Transactions', icon: IconTransactions },
  { to: '/transfers', label: 'Wire Transfers', icon: IconTransfer },
  { to: '/payees', label: 'Payees', icon: IconUsers },
  { to: '/support', label: 'Support & Disputes', icon: IconTicket },
  { to: '/profile', label: 'Profile & KYC', icon: IconUser },
];

const adminNav: NavItem[] = [
  { to: '/admin', label: 'Back-Office Overview', icon: IconDashboard, end: true },
  { to: '/admin/users', label: 'Customers', icon: IconUsers },
  { to: '/admin/transfers', label: 'Wire Approvals', icon: IconTransfer },
  { to: '/admin/tickets', label: 'Support Desk', icon: IconTicket },
  { to: '/admin/kyc', label: 'KYC Review', icon: IconShield },
];

export function Layout({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = user?.role === 'admin';
  const nav = isAdmin ? adminNav : customerNav;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const sidebar = (
    <div className="flex h-full flex-col bg-navy-950 text-white">
      <div className="flex items-center gap-3 px-5 py-5">
        <LogoMark className="h-9 w-9" />
        <div>
          <p className="text-sm font-bold leading-tight tracking-tight">ApexTrust</p>
          <p className="text-[11px] font-medium uppercase tracking-widest text-navy-300">Commercial Bank</p>
        </div>
      </div>

      <div className="mx-4 mb-4 rounded-lg border border-white/10 bg-white/5 px-3 py-2.5">
        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-navy-300">
          <IconGlobe className="h-3.5 w-3.5" />
          {isAdmin ? 'Back-Office Portal' : 'Business Banking'}
        </div>
        <p className="mt-1 truncate text-xs text-navy-200">{user?.email}</p>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {nav.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
            >
              <Icon className="h-[18px] w-[18px] shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="border-t border-white/10 p-3">
        <div className="mb-2 flex items-center gap-3 rounded-lg px-2 py-2">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-500/20 text-xs font-bold text-accent-300">
            {initials(user?.name || 'User')}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">{user?.name}</p>
            <p className="truncate text-[11px] capitalize text-navy-300">{user?.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-navy-200 transition hover:bg-white/10 hover:text-white"
        >
          <IconLogout className="h-[18px] w-[18px]" />
          Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <aside className="hidden w-64 shrink-0 lg:block">
        <div className="fixed inset-y-0 left-0 w-64">{sidebar}</div>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/60" onClick={() => setMobileOpen(false)} />
          <div className="absolute inset-y-0 left-0 w-64">
            {sidebar}
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1.5 text-white/70 hover:bg-white/10"
              aria-label="Close navigation"
            >
              <IconX className="h-5 w-5" />
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <IconMenu className="h-5 w-5" />
            </button>
            <div className="hidden items-center gap-2 text-sm text-slate-500 sm:flex">
              <IconShield className="h-4 w-4 text-accent-600" />
              <span className="font-medium">256-bit TLS Session</span>
              <span className="text-slate-300">•</span>
              <span>Member FDIC · Equal Housing Lender</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="relative rounded-lg p-2 text-slate-500 hover:bg-slate-100"
              aria-label="Notifications"
            >
              <IconBell className="h-5 w-5" />
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-accent-500 ring-2 ring-white" />
            </button>
            <div className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 sm:flex">
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-navy-800 text-[11px] font-bold text-white">
                {initials(user?.name || 'User')}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-semibold text-slate-800">{user?.name}</p>
                <p className="text-[10px] capitalize text-slate-500">{user?.role}</p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-7xl animate-fade-in-up">{children}</div>
        </main>

        <footer className="border-t border-slate-200 bg-white px-6 py-4 text-center text-xs text-slate-400">
          © 2026 ApexTrust Commercial Bank, N.A. · Training lab environment · Not a real financial institution
        </footer>
      </div>
    </div>
  );
}
