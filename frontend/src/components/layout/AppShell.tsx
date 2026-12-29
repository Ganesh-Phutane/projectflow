import * as Menu from '@radix-ui/react-dropdown-menu';
import { useQuery } from '@tanstack/react-query';
import { BarChart3, Bell, Briefcase, Building2, CheckSquare, ChevronDown, Columns3, Compass, FolderKanban, Globe, LayoutDashboard, ListChecks, LogOut, Menu as MenuIcon, Mic, Moon, Rocket, Search, Settings, Sun, UserCheck, Users, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useUser, useAuth } from '@/auth/AuthContext';
import { Avatar, Dialog } from '@/components/ui';
import { api } from '@/lib/api';
import { TIMEZONE_PRESETS } from '@/lib/career';
import { can, ROLE_LABEL } from '@/lib/constants';
import { applyTheme, cycleTheme, getSavedTheme, type ThemeMode } from '@/lib/theme';
import type { NotificationPage, Role } from '@/lib/types';
import { cn } from '@/lib/utils';

const NAV: { to: string; label: string; icon: typeof Bell; show?: (r: Role) => boolean }[] = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/my-tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/issues', label: 'All Issues', icon: ListChecks },
  { to: '/boards', label: 'Boards', icon: Columns3 },
  { to: '/teams', label: 'Teams & Members', icon: Users },
  { to: '/reports', label: 'Reports', icon: BarChart3, show: can.viewReports },
  { to: '/notifications', label: 'Notifications', icon: Bell },
  { to: '/settings', label: 'Settings & Administration', icon: Settings, show: can.viewAudit },
];

const PLATFORM_NAV = [{ to: '/organizations', label: 'Organizations', icon: Building2 }];

const CAREER_NAV = [
  { to: '/career/hub', label: 'Career Hub', icon: Rocket },
  { to: '/career/discovery', label: 'Career Discovery', icon: Compass },
  { to: '/career/interview', label: 'Interview Studio', icon: Mic },
  { to: '/career/opportunities', label: 'Opportunities', icon: Briefcase },
  { to: '/career/profile', label: 'Career Profile', icon: UserCheck },
];

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const user = useUser();
  const items = user.role === 'SUPER_ADMIN' ? PLATFORM_NAV : NAV.filter((n) => !n.show || n.show(user.role));
  return (
    <nav aria-label="Main" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
      <p className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-muted">{user.role === 'SUPER_ADMIN' ? 'Platform' : 'Workspace'}</p>
      {items.map(({ to, label, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-primary-soft text-primary' : 'text-muted hover:bg-surface-2 hover:text-fg')
          }
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden />
          {label}
        </NavLink>
      ))}
      {user.role !== 'SUPER_ADMIN' && (
        <>
          <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-muted">Career Studio</p>
          {CAREER_NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn('flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-primary-soft text-primary shadow-sm' : 'text-muted hover:bg-surface-2 hover:text-fg')
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden />
              {label}
            </NavLink>
          ))}
        </>
      )}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex h-14 items-center gap-2 border-b border-border px-5">
      <span aria-hidden className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-primary text-primary-fg">
        <Columns3 className="h-4 w-4" />
      </span>
      <span className="text-sm font-bold tracking-wide">PROJECTFLOW</span>
    </div>
  );
}

export function AppShell() {
  const user = useUser();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState<ThemeMode>(getSavedTheme);
  const [tzId, setTzId] = useState<string>('Local');
  const [nowText, setNowText] = useState('');
  const [infoModal, setInfoModal] = useState<'terms' | 'about' | 'contact' | null>(null);

  useEffect(() => {
    const preset = TIMEZONE_PRESETS.find((t) => t.id === tzId) ?? TIMEZONE_PRESETS[0];
    const updateClock = () => {
      try {
        setNowText(
          new Intl.DateTimeFormat(undefined, {
            timeZone: preset.zone,
            hour: '2-digit',
            minute: '2-digit',
            timeZoneName: 'short',
          }).format(new Date()),
        );
      } catch {
        setNowText(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      }
    };
    updateClock();
    const timer = setInterval(updateClock, 30_000);
    return () => clearInterval(timer);
  }, [tzId]);

  const toggleTheme = () => {
    const next = cycleTheme(theme);
    setTheme(next);
    applyTheme(next);
  };

  const unread = useQuery({
    queryKey: ['notifications', 'unread'],
    queryFn: () => api<NotificationPage>('/notifications', { query: { unreadOnly: true, pageSize: 1 } }),
    refetchInterval: 30_000, // PRD calls for real-time; polling keeps the MVP simple (WebSockets are a later phase)
    enabled: user.role !== 'SUPER_ADMIN',
  });

  const search = (e: FormEvent) => {
    e.preventDefault();
    if (q.trim()) navigate(`/issues?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <div className="flex h-full">
      <a href="#main" className="sr-only z-50 rounded bg-primary px-3 py-2 text-primary-fg focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-surface lg:flex">
        <Brand />
        <SideNav />
        {user.organization && <p className="truncate border-t border-border px-5 py-3 text-xs text-muted">{user.organization.name}</p>}
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true" aria-label="Navigation">
          <button className="absolute inset-0 bg-slate-950/50" aria-label="Close menu" onClick={() => setDrawer(false)} />
          <aside className="relative flex h-full w-72 max-w-[85vw] flex-col bg-surface shadow-xl">
            <div className="flex items-center justify-between pr-3">
              <Brand />
              <button className="rounded-md p-1.5 text-muted hover:bg-surface-2" aria-label="Close menu" onClick={() => setDrawer(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <SideNav onNavigate={() => setDrawer(false)} />
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface px-4">
          <button className="rounded-md p-1.5 text-muted hover:bg-surface-2 lg:hidden" aria-label="Open menu" onClick={() => setDrawer(true)}>
            <MenuIcon className="h-5 w-5" />
          </button>

          {user.role !== 'SUPER_ADMIN' && (
            <form onSubmit={search} role="search" className="relative max-w-md flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search tasks"
                placeholder="Search tasks by key or text…"
                className="h-9 w-full rounded-md border border-border bg-surface-2 pl-9 pr-3 text-sm placeholder:text-muted/70"
              />
            </form>
          )}
          <div className="flex-1" />

          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-md p-2 text-muted hover:bg-surface-2 hover:text-fg"
            aria-label={`Switch theme (current: ${theme})`}
            title={`Theme: ${theme}`}
          >
            {theme === 'dark' ? <Moon className="h-4 w-4" aria-hidden /> : <Sun className="h-4 w-4" aria-hidden />}
          </button>

          {user.role !== 'SUPER_ADMIN' && (
            <NavLink to="/notifications" className="relative rounded-md p-2 text-muted hover:bg-surface-2" aria-label={`Notifications${unread.data?.unreadCount ? `, ${unread.data.unreadCount} unread` : ''}`}>
              <Bell className="h-5 w-5" aria-hidden />
              {!!unread.data?.unreadCount && (
                <span className="absolute -right-0.5 -top-0.5 min-w-[18px] rounded-full bg-danger px-1 text-center text-[11px] font-semibold leading-[18px] text-primary-fg">
                  {unread.data.unreadCount > 99 ? '99+' : unread.data.unreadCount}
                </span>
              )}
            </NavLink>
          )}

          <Menu.Root>
            <Menu.Trigger className="flex items-center gap-2 rounded-md p-1 pr-2 hover:bg-surface-2">
              <span className="sr-only">Account menu for</span>
              <Avatar name={user.name} size={30} />
              <span className="hidden text-left leading-tight sm:block">
                <span className="block text-sm font-medium">{user.name}</span>
                <span className="block text-xs text-muted">{ROLE_LABEL[user.role]}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-muted" aria-hidden />
            </Menu.Trigger>
            <Menu.Portal>
              <Menu.Content align="end" sideOffset={6} className="z-50 min-w-[200px] rounded-md border border-border bg-surface p-1 shadow-lg">
                <div className="px-3 py-2 text-xs text-muted">{user.email}</div>
                {user.role !== 'SUPER_ADMIN' && (
                  <Menu.Item onSelect={() => navigate(`/users/${user.id}`)} className="cursor-pointer rounded px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface-2">
                    My profile
                  </Menu.Item>
                )}
                <Menu.Item
                  onSelect={() => void signOut().then(() => navigate('/login'))}
                  className="flex cursor-pointer items-center gap-2 rounded px-3 py-2 text-sm outline-none data-[highlighted]:bg-surface-2"
                >
                  <LogOut className="h-4 w-4" aria-hidden /> Sign out
                </Menu.Item>
              </Menu.Content>
            </Menu.Portal>
          </Menu.Root>
        </header>

        <main id="main" tabIndex={-1} key={location.pathname.split('/')[1]} className="flex-1 overflow-y-auto p-4 sm:p-6">
          <div className="mx-auto w-full max-w-[1400px]">
            <Outlet />
          </div>
          <footer className="mx-auto mt-10 flex w-full max-w-[1400px] flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted">
            <div className="flex items-center gap-2">
              <Globe className="h-3.5 w-3.5 text-primary" />
              <select
                aria-label="Timezone"
                value={tzId}
                onChange={(e) => setTzId(e.target.value)}
                className="rounded border border-border bg-surface px-2 py-1 text-xs text-fg"
              >
                {TIMEZONE_PRESETS.map((tz) => (
                  <option key={tz.id} value={tz.id}>{tz.label}</option>
                ))}
              </select>
              <span className="font-medium text-fg">{nowText}</span>
            </div>
            <div className="flex items-center gap-4">
              <button type="button" onClick={() => setInfoModal('terms')} className="hover:text-fg hover:underline">Terms</button>
              <button type="button" onClick={() => setInfoModal('about')} className="hover:text-fg hover:underline">About</button>
              <button type="button" onClick={() => setInfoModal('contact')} className="hover:text-fg hover:underline">Contact</button>
            </div>
          </footer>
        </main>

        <Dialog open={infoModal === 'terms'} onOpenChange={(o) => !o && setInfoModal(null)} title="Career Studio Principles & Terms">
          <ul className="list-disc space-y-2 pl-4 text-sm text-muted">
            <li><strong className="text-fg">Candidate Ownership:</strong> Your career profile, goals, and resumes belong to you.</li>
            <li><strong className="text-fg">Bias-Free Evaluation:</strong> Interview rubrics score clarity, pace, structure, and filler words — ignoring demographics.</li>
            <li><strong className="text-fg">Frozen Snapshots:</strong> Submitted job applications freeze your attached resume snapshot.</li>
            <li><strong className="text-fg">Account Control:</strong> Export your complete studio records as JSON anytime.</li>
          </ul>
        </Dialog>
        <Dialog open={infoModal === 'about'} onOpenChange={(o) => !o && setInfoModal(null)} title="About ProjectFlow Career Studio">
          <p className="text-sm text-muted">
            Integrated 5-module Career & Growth Studio inside ProjectFlow: Career Discovery, 4-Mode AI Interview Studio, PDF/XLSX Resume Intelligence & Opportunities, Career Hub, and Candidate Profile controls across 7 industry sectors.
          </p>
        </Dialog>
        <Dialog open={infoModal === 'contact'} onOpenChange={(o) => !o && setInfoModal(null)} title="Contact & Support">
          <div className="space-y-2 text-sm text-muted">
            <p><strong className="text-fg">Support:</strong> support@projectflow.local</p>
            <p><strong className="text-fg">Hubs:</strong> Pune & Bengaluru · Global Remote</p>
          </div>
        </Dialog>
      </div>
    </div>
  );
}
