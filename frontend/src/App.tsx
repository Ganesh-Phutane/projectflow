import { Component, lazy, Suspense, useEffect, type ErrorInfo, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { AppShell } from '@/components/layout/AppShell';
import { Spinner } from '@/components/ui';
import { can } from '@/lib/constants';
import { applyTheme, getSavedTheme } from '@/lib/theme';
import type { Role } from '@/lib/types';
import { AcceptInvitePage, ForgotPasswordPage, LoginPage, ResetPasswordPage } from '@/pages/auth';
import { LandingPage } from '@/pages/LandingPage';

// Route-level code splitting keeps the first load small (charts and the board are only fetched when needed).
const DashboardPage = lazy(() => import('@/pages/dashboard-projects').then((m) => ({ default: m.DashboardPage })));
const ProjectsPage = lazy(() => import('@/pages/dashboard-projects').then((m) => ({ default: m.ProjectsPage })));
const BoardsPage = lazy(() => import('@/pages/dashboard-projects').then((m) => ({ default: m.BoardsPage })));
const ProjectDetailPage = lazy(() => import('@/pages/project-detail').then((m) => ({ default: m.ProjectDetailPage })));
const MyTasksPage = lazy(() => import('@/pages/issues').then((m) => ({ default: m.MyTasksPage })));
const AllIssuesPage = lazy(() => import('@/pages/issues').then((m) => ({ default: m.AllIssuesPage })));
const IssueDetailPage = lazy(() => import('@/pages/issues').then((m) => ({ default: m.IssueDetailPage })));
const TeamsPage = lazy(() => import('@/pages/people').then((m) => ({ default: m.TeamsPage })));
const UserProfilePage = lazy(() => import('@/pages/people').then((m) => ({ default: m.UserProfilePage })));
const NotificationsPage = lazy(() => import('@/pages/admin').then((m) => ({ default: m.NotificationsPage })));
const ReportsPage = lazy(() => import('@/pages/admin').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('@/pages/admin').then((m) => ({ default: m.SettingsPage })));
const OrganizationsPage = lazy(() => import('@/pages/admin').then((m) => ({ default: m.OrganizationsPage })));
const CareerHubPage = lazy(() => import('@/pages/career/CareerHubPage').then((m) => ({ default: m.CareerHubPage })));
const CareerDiscoveryPage = lazy(() => import('@/pages/career/CareerDiscoveryPage').then((m) => ({ default: m.CareerDiscoveryPage })));
const InterviewStudioPage = lazy(() => import('@/pages/career/InterviewStudioPage').then((m) => ({ default: m.InterviewStudioPage })));
const OpportunitiesPage = lazy(() => import('@/pages/career/OpportunitiesPage').then((m) => ({ default: m.OpportunitiesPage })));
const CareerProfilePage = lazy(() => import('@/pages/career/CareerProfilePage').then((m) => ({ default: m.CareerProfilePage })));

/** Everything below requires a session; the Super Admin lives in a separate, platform-only area. */
function Protected() {
  const { user, status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <div className="h-full"><Spinner label="Signing you in" /></div>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  const platform = user.role === 'SUPER_ADMIN';
  const onPlatformRoute = location.pathname.startsWith('/organizations');
  if (platform && !onPlatformRoute) return <Navigate to="/organizations" replace />;
  if (!platform && onPlatformRoute) return <Navigate to="/dashboard" replace />;
  return <AppShell />;
}

/** Wraps the lazily loaded route element so the shell stays visible while the page chunk loads. */
function Lazy({ children }: { children: JSX.Element }) {
  return <Suspense fallback={<Spinner />}>{children}</Suspense>;
}

function Gate({ allow, children }: { allow: (r: Role) => boolean; children: JSX.Element }) {
  const { user } = useAuth();
  return user && allow(user.role) ? children : <Navigate to="/dashboard" replace />;
}

function NotFound() {
  return (
    <div className="py-20 text-center">
      <p className="text-4xl font-semibold">404</p>
      <p className="mt-2 text-muted">That page does not exist.</p>
    </div>
  );
}

class AppErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err: Error, info: ErrorInfo) {
    console.error('App render error:', err, info);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-full items-center justify-center bg-bg p-6 text-fg">
          <div className="max-w-md rounded-xl border border-border bg-surface p-6 text-center shadow-3d">
            <h1 className="text-lg font-semibold">Something went wrong</h1>
            <p className="mt-2 text-sm text-muted">The page encountered an unexpected error. Return home or reload to continue.</p>
            <div className="mt-4 flex justify-center gap-2">
              <a href="/" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-fg">Back to Home</a>
              <button type="button" onClick={() => window.location.reload()} className="rounded-lg border border-border bg-surface-2 px-4 py-2 text-sm font-medium">Reload</button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  useEffect(() => {
    applyTheme(getSavedTheme());
  }, []);

  return (
    <AppErrorBoundary>
      <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route path="/accept-invite" element={<AcceptInvitePage />} />

      <Route element={<Protected />}>
        <Route path="dashboard" element={<Lazy><DashboardPage /></Lazy>} />
        <Route path="projects" element={<Lazy><ProjectsPage /></Lazy>} />
        <Route path="projects/:key" element={<Lazy><ProjectDetailPage /></Lazy>} />
        <Route path="boards" element={<Lazy><BoardsPage /></Lazy>} />
        <Route path="my-tasks" element={<Lazy><MyTasksPage /></Lazy>} />
        <Route path="issues" element={<Lazy><AllIssuesPage /></Lazy>} />
        <Route path="issues/:key" element={<Lazy><IssueDetailPage /></Lazy>} />
        <Route path="teams" element={<Lazy><TeamsPage /></Lazy>} />
        <Route path="users/:id" element={<Lazy><UserProfilePage /></Lazy>} />
        <Route path="reports" element={<Gate allow={can.viewReports}><Lazy><ReportsPage /></Lazy></Gate>} />
        <Route path="notifications" element={<Lazy><NotificationsPage /></Lazy>} />
        <Route path="settings" element={<Gate allow={can.viewAudit}><Lazy><SettingsPage /></Lazy></Gate>} />
        <Route path="organizations" element={<Lazy><OrganizationsPage /></Lazy>} />
        <Route path="career/hub" element={<Lazy><CareerHubPage /></Lazy>} />
        <Route path="career/discovery" element={<Lazy><CareerDiscoveryPage /></Lazy>} />
        <Route path="career/interview" element={<Lazy><InterviewStudioPage /></Lazy>} />
        <Route path="career/opportunities" element={<Lazy><OpportunitiesPage /></Lazy>} />
        <Route path="career/profile" element={<Lazy><CareerProfilePage /></Lazy>} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
    </AppErrorBoundary>
  );
}
