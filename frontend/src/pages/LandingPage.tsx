import { ArrowRight, Briefcase, CheckCircle2, Columns3, Compass, FolderKanban, Globe, Layers, Mic, Moon, Rocket, ShieldCheck, Sun, UserCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { Badge, Button, Dialog, Spinner } from '@/components/ui';
import { Card3D, Ring3D, Stage3D, StatCube3D } from '@/components/ui/3d';
import { TIMEZONE_PRESETS } from '@/lib/career';
import { applyTheme, cycleTheme, getSavedTheme, type ThemeMode } from '@/lib/theme';

const MODULES = [
  {
    icon: FolderKanban,
    badge: 'ProjectFlow Core',
    title: 'Multi-Tenant Projects & Kanban',
    desc: 'Organize teams, sprints, drag-and-drop Kanban boards, issue tracking, reports, and role-based permissions.',
  },
  {
    icon: Rocket,
    badge: 'Module 04',
    title: '3D Career Command Hub',
    desc: 'Track capability readiness, personal career milestones (Planned, In Progress, Completed), and learning hours.',
  },
  {
    icon: Compass,
    badge: 'Module 01',
    title: 'Career Discovery Studio',
    desc: 'Explore live market trends across 7 sectors, run AI capability assessments, and generate a 90-day roadmap.',
  },
  {
    icon: Mic,
    badge: 'Module 02',
    title: '4-Mode AI Interview Studio',
    desc: 'Practice Mock, Voice-Based (mic + readout), Technical, and Behavioral STAR interviews with filler-word scoring.',
  },
  {
    icon: Briefcase,
    badge: 'Module 03',
    title: 'Opportunities & Resume Intelligence',
    desc: 'Upload PDF & XLSX resumes, match skills against curated roles, and apply with frozen resume snapshots.',
  },
  {
    icon: UserCheck,
    badge: 'Module 05',
    title: 'Candidate Profile & Data Controls',
    desc: 'Manage portfolio links, private contact info, theme/timezone preferences, consent toggles, and full JSON export.',
  },
];

export function LandingPage() {
  const { user, status } = useAuth();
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

  if (status === 'loading') {
    return (
      <div className="flex h-full items-center justify-center">
        <Spinner label="Loading ProjectFlow" />
      </div>
    );
  }
  if (user) {
    return <Navigate to={user.role === 'SUPER_ADMIN' ? '/organizations' : '/dashboard'} replace />;
  }

  const toggleTheme = () => {
    const next = cycleTheme(theme);
    setTheme(next);
    applyTheme(next);
  };

  return (
    <div id="top" className="min-h-full bg-bg text-fg">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5">
            <span aria-hidden className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-fg shadow-3d">
              <Columns3 className="h-4 w-4" />
            </span>
            <span className="text-sm font-bold tracking-wider">PROJECTFLOW</span>
          </a>

          <nav className="hidden items-center gap-6 text-sm font-medium text-muted md:flex">
            <a href="#modules" className="hover:text-fg">Modules</a>
            <a href="#how-it-works" className="hover:text-fg">How it works</a>
            <a href="#security" className="hover:text-fg">Privacy</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-lg border border-border bg-surface-2 p-2 text-muted hover:text-fg"
              aria-label={`Switch theme (current: ${theme})`}
            >
              {theme === 'dark' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            <Link to="/login">
              <Button size="sm">
                Sign in <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-16 px-4 py-10 sm:px-6 sm:py-14">
        {/* 3D Hero Stage */}
        <Stage3D
          badge="ProjectFlow · Workspace + 3D Career Studio"
          title="Ship Projects Together. Grow Your Career Privately."
          description="A unified multi-tenant project management platform paired with a 5-module 3D Career & Interview Studio: Kanban workflows, AI capability assessments, 4-mode voice/technical interview practice, and PDF/XLSX resume intelligence."
          actions={
            <>
              <Link to="/login">
                <Button>
                  Get started <ArrowRight className="ml-1.5 h-4 w-4" />
                </Button>
              </Link>
              <a href="#modules">
                <Button variant="secondary">Explore modules</Button>
              </a>
            </>
          }
          rightVisual={
            <div className="flex items-center gap-4">
              <Ring3D value={88} label="Readiness" size={116} />
            </div>
          }
        />

        {/* Highlights */}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCube3D label="Studio Modules" value="5" sublabel="Discovery to Profile" icon={<Layers className="h-5 w-5" />} accent="primary" />
          <StatCube3D label="Interview Modes" value="4" sublabel="Mock, Voice, Tech, STAR" icon={<Mic className="h-5 w-5" />} accent="ok" />
          <StatCube3D label="Industry Sectors" value="7" sublabel="IT, Finance, Health & more" icon={<Compass className="h-5 w-5" />} accent="primary" />
          <StatCube3D label="Resume Engine" value="PDF + XLSX" sublabel="Frozen app snapshots" icon={<ShieldCheck className="h-5 w-5" />} accent="warn" />
        </div>

        {/* Modules Grid */}
        <section id="modules" className="space-y-6">
          <div className="max-w-2xl">
            <Badge className="bg-primary-soft text-primary">Unified Platform</Badge>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">Everything built into one 3D workspace</h2>
            <p className="mt-1.5 text-sm text-muted">
              Manage organization projects and issues alongside your private career discovery, interview practice, and resume intelligence.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {MODULES.map((m) => {
              const Icon = m.icon;
              return (
                <Card3D key={m.title} className="p-5" intensity={7}>
                  <div className="flex items-center justify-between">
                    <Badge className="bg-primary-soft text-primary">{m.badge}</Badge>
                    <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/20 bg-primary-soft text-primary">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-fg">{m.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{m.desc}</p>
                </Card3D>
              );
            })}
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="space-y-6">
          <div className="max-w-2xl">
            <Badge className="bg-ok-soft text-ok">Workflow</Badge>
            <h2 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">How ProjectFlow works</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              { step: '01', title: 'Sign in & select sector', desc: 'Authenticate with your ProjectFlow account and choose your primary industry sector.' },
              { step: '02', title: 'Collaborate & practice', desc: 'Run Kanban boards and projects with your team while practicing AI interviews privately.' },
              { step: '03', title: 'Match, track & grow', desc: 'Upload PDF/XLSX resumes, submit applications with frozen snapshots, and log 90-day milestones.' },
            ].map((item) => (
              <Card3D key={item.step} className="p-5" intensity={6}>
                <span className="text-xs font-bold uppercase tracking-widest text-primary">Step {item.step}</span>
                <h3 className="mt-2 text-base font-semibold text-fg">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted">{item.desc}</p>
              </Card3D>
            ))}
          </div>
        </section>

        {/* Privacy & Fairness */}
        <section id="security">
          <Card3D className="p-6" intensity={4}>
            <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1.5">
                <h2 className="flex items-center gap-2 text-lg font-semibold">
                  <CheckCircle2 className="h-5 w-5 text-ok" /> Bias-Free Evaluation & Candidate Ownership
                </h2>
                <p className="text-sm text-muted">
                  Interview rubrics score clarity, pace, structure, and filler-word density only — ignoring demographics. Export your complete records as JSON anytime.
                </p>
              </div>
              <Link to="/login" className="shrink-0">
                <Button>Sign in to Workspace</Button>
              </Link>
            </div>
          </Card3D>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface/60">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-muted sm:px-6">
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
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setInfoModal('terms')} className="hover:text-fg hover:underline">Terms</button>
            <button type="button" onClick={() => setInfoModal('about')} className="hover:text-fg hover:underline">About</button>
            <button type="button" onClick={() => setInfoModal('contact')} className="hover:text-fg hover:underline">Contact</button>
          </div>
        </div>
      </footer>

      <Dialog open={infoModal === 'terms'} onOpenChange={(o) => !o && setInfoModal(null)} title="Principles & Terms">
        <ul className="list-disc space-y-2 pl-4 text-sm text-muted">
          <li><strong className="text-fg">Candidate Ownership:</strong> Your career profile, goals, and resumes belong to you.</li>
          <li><strong className="text-fg">Bias-Free Evaluation:</strong> Interview rubrics score clarity, pace, and structure — ignoring demographics.</li>
          <li><strong className="text-fg">Frozen Snapshots:</strong> Submitted applications freeze your attached resume snapshot.</li>
          <li><strong className="text-fg">Account Control:</strong> Export your complete studio records as JSON anytime.</li>
        </ul>
      </Dialog>
      <Dialog open={infoModal === 'about'} onOpenChange={(o) => !o && setInfoModal(null)} title="About ProjectFlow">
        <p className="text-sm text-muted">
          ProjectFlow combines multi-tenant project & task management with a 5-module 3D Career & Growth Studio across 7 industry sectors.
        </p>
      </Dialog>
      <Dialog open={infoModal === 'contact'} onOpenChange={(o) => !o && setInfoModal(null)} title="Contact & Support">
        <div className="space-y-2 text-sm text-muted">
          <p><strong className="text-fg">Support:</strong> support@projectflow.local</p>
          <p><strong className="text-fg">Hubs:</strong> Pune & Bengaluru · Global Remote</p>
        </div>
      </Dialog>
    </div>
  );
}
