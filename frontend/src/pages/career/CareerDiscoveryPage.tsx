import { Compass, Lightbulb, Mic, Search, Sparkles, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '@/components/toast';
import { Badge, Button, Field, Input, Select, Textarea } from '@/components/ui';
import { Card3D, Ring3D, Stage3D } from '@/components/ui/3d';
import {
  ASSESSMENT_QUESTIONS,
  EXPERIENCE_LEVELS,
  MARKET_TRENDS,
  SECTORS,
  WORK_MODES,
  computePotentialReport,
  useCareerWorkspace,
} from '@/lib/career';

type DiscoveryTab = 'exploration' | 'interests' | 'assessment' | 'report' | 'suggestions';

export function CareerDiscoveryPage() {
  const toast = useToast();
  const { workspace, updateProfile } = useCareerWorkspace();
  const { profile } = workspace;

  const [tab, setTab] = useState<DiscoveryTab>('exploration');
  const [fieldFilter, setFieldFilter] = useState<string>('ALL');
  const [modeFilter, setModeFilter] = useState<string>('ALL');
  const [levelFilter, setLevelFilter] = useState<string>('ALL');
  const [keyword, setKeyword] = useState('');

  const [workStyle, setWorkStyle] = useState(profile.interestsData.workStyle);
  const [eduSnapshot, setEduSnapshot] = useState(profile.interestsData.educationSnapshot);
  const [goalNote, setGoalNote] = useState(profile.interestsData.careerGoalNote);
  const [strengths, setStrengths] = useState<Record<string, number>>(profile.interestsData.strengths);
  const [answers, setAnswers] = useState<Record<string, string>>(profile.assessmentData.answers ?? {});

  const filteredTrends = MARKET_TRENDS.filter((t) => {
    if (fieldFilter !== 'ALL' && t.field !== fieldFilter) return false;
    if (modeFilter !== 'ALL' && t.workMode !== modeFilter) return false;
    if (levelFilter !== 'ALL' && t.level !== levelFilter) return false;
    if (keyword.trim()) {
      const q = keyword.toLowerCase();
      return (
        t.role.toLowerCase().includes(q) ||
        t.outlook.toLowerCase().includes(q) ||
        t.topSkills.some((s) => s.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const saveInterests = async () => {
    await updateProfile.mutateAsync({
      interestsData: {
        workStyle,
        educationSnapshot: eduSnapshot,
        careerGoalNote: goalNote,
        strengths,
      },
    });
    toast.success('Interests & strengths saved');
  };

  const runAssessment = async () => {
    const report = computePotentialReport(answers, profile);
    await updateProfile.mutateAsync({
      assessmentData: { answers, completedAt: new Date().toISOString() },
      potentialReport: report,
    });
    setTab('report');
    toast.success('AI Potential Report generated!');
  };

  const report = profile.potentialReport ?? computePotentialReport(answers, profile);

  return (
    <div className="space-y-6">
      <Stage3D
        badge="Module 01 · Career Discovery Studio"
        title="Explore Markets, Strengths & 90-Day Potential"
        description="Filter live market trend outlooks across 7 industry sectors, calibrate your strengths, complete the AI capability assessment, and generate a personalized 90-day roadmap."
        rightVisual={<Ring3D value={report.overallScore} label="Potential" />}
      />

      {/* 3D Tab Bar */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['exploration', 'Exploration'],
            ['interests', 'Interests & Strengths'],
            ['assessment', 'AI Assessment'],
            ['report', 'Potential Report'],
            ['suggestions', 'Career Suggestions'],
          ] as [DiscoveryTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-xl border px-4 py-2 text-sm font-medium transition-all ${
              tab === id
                ? 'border-primary bg-primary text-primary-fg shadow-3d'
                : 'border-border bg-surface text-muted hover:border-primary/40 hover:text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'exploration' && (
        <div className="space-y-4">
          <Card3D className="p-4" intensity={3}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Field / Sector">
                {(p) => (
                  <Select {...p} value={fieldFilter} onChange={(e) => setFieldFilter(e.target.value)}>
                    <option value="ALL">All Sectors (7)</option>
                    {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Work mode">
                {(p) => (
                  <Select {...p} value={modeFilter} onChange={(e) => setModeFilter(e.target.value)}>
                    <option value="ALL">All Modes</option>
                    {WORK_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Experience level">
                {(p) => (
                  <Select {...p} value={levelFilter} onChange={(e) => setLevelFilter(e.target.value)}>
                    <option value="ALL">All Levels</option>
                    {EXPERIENCE_LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Keyword or role">
                {(p) => (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <Input {...p} value={keyword} onChange={(e) => setKeyword(e.target.value)} placeholder="e.g. TypeScript, Risk" className="pl-8" />
                  </div>
                )}
              </Field>
            </div>
          </Card3D>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredTrends.map((t) => (
              <Card3D key={t.id} className="p-5" intensity={6}>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge className="bg-primary-soft text-primary">{t.field}</Badge>
                      <Badge className="bg-ok-soft text-ok">{t.demandGrowth}</Badge>
                      <Badge className="bg-surface-2 text-muted">{t.workMode}</Badge>
                    </div>
                    <h3 className="mt-2 text-lg font-semibold text-fg">{t.role}</h3>
                    <p className="text-xs text-muted">{t.level} · Source: {t.sourceLabel}</p>
                  </div>
                  <TrendingUp className="h-5 w-5 shrink-0 text-primary" />
                </div>
                <p className="mt-3 text-sm text-muted">{t.outlook}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {t.topSkills.map((s) => (
                    <span key={s} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs font-medium text-fg">
                      {s}
                    </span>
                  ))}
                </div>
              </Card3D>
            ))}
          </div>
        </div>
      )}

      {tab === 'interests' && (
        <Card3D className="p-6" intensity={4}>
          <h2 className="text-lg font-semibold">Interests & Core Strengths</h2>
          <p className="mt-1 text-sm text-muted">Calibrate your preferred work environment and self-assessed capability strengths.</p>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <Field label="Preferred work style">
              {(p) => (
                <Select {...p} value={workStyle} onChange={(e) => setWorkStyle(e.target.value)}>
                  <option value="Hybrid collaboration">Hybrid collaboration</option>
                  <option value="Remote independent focus">Remote independent focus</option>
                  <option value="On-site team environment">On-site team environment</option>
                </Select>
              )}
            </Field>
            <Field label="Education & experience snapshot">
              {(p) => <Input {...p} value={eduSnapshot} onChange={(e) => setEduSnapshot(e.target.value)} placeholder="e.g. B.Tech CS · 3 yrs Full-Stack" />}
            </Field>
          </div>

          <div className="mt-4">
            <Field label="Career goal note">
              {(p) => <Textarea {...p} value={goalNote} onChange={(e) => setGoalNote(e.target.value)} rows={2} placeholder="What kind of problems and teams do you want to work on next?" />}
            </Field>
          </div>

          <div className="mt-5 space-y-3">
            <p className="text-sm font-medium text-fg">Strength Ratings (1–10)</p>
            {Object.entries(strengths).map(([k, val]) => (
              <div key={k} className="flex items-center justify-between gap-4 rounded-xl border border-border bg-surface-2/60 px-4 py-2.5">
                <span className="text-sm font-medium text-fg">{k}</span>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={val}
                    onChange={(e) => setStrengths((prev) => ({ ...prev, [k]: Number(e.target.value) }))}
                    className="accent-primary"
                  />
                  <span className="w-6 text-right text-sm font-bold text-primary">{val}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex justify-end">
            <Button onClick={saveInterests}>Save Interests & Strengths</Button>
          </div>
        </Card3D>
      )}

      {tab === 'assessment' && (
        <Card3D className="p-6" intensity={4}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-semibold">AI Capability Assessment</h2>
              <p className="mt-1 text-sm text-muted">Answer 4 scenario prompts to generate your Potential Report and 90-day roadmap.</p>
            </div>
            <Sparkles className="h-6 w-6 text-primary" />
          </div>

          <div className="mt-5 space-y-5">
            {ASSESSMENT_QUESTIONS.map((q) => (
              <div key={q.id} className="rounded-xl border border-border bg-surface-2/50 p-4">
                <p className="font-medium text-fg">{q.prompt}</p>
                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {q.options.map((opt) => {
                    const selected = answers[q.id] === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt.value }))}
                        className={`rounded-xl border p-3 text-left text-sm transition-all ${
                          selected
                            ? 'border-primary bg-primary-soft font-medium text-fg shadow-sm'
                            : 'border-border bg-surface text-muted hover:border-primary/40 hover:text-fg'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-5 flex justify-end">
            <Button onClick={runAssessment} disabled={Object.keys(answers).length < 2}>
              {profile.potentialReport ? 'Retake & Update Report' : 'Generate AI Potential Report'}
            </Button>
          </div>
        </Card3D>
      )}

      {tab === 'report' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card3D className="p-5 lg:col-span-2" intensity={5}>
            <h2 className="text-lg font-semibold">Capability Potential Profile</h2>
            <div className="mt-4 space-y-3">
              {report.dimensions.map((d) => (
                <div key={d.name}>
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-fg">{d.name}</span>
                    <span className="font-bold text-primary">{d.score}%</span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-2">
                    <div className="h-full rounded-full bg-primary transition-all duration-500" style={{ width: `${d.score}%` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl border border-ok/25 bg-ok-soft/40 p-4">
                <h3 className="text-sm font-semibold text-ok">Core Strength Highlights</h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-fg">
                  {report.coreStrengths.map((s) => <li key={s}>{s}</li>)}
                </ul>
              </div>
              <div className="rounded-xl border border-warn/25 bg-warn-soft/40 p-4">
                <h3 className="text-sm font-semibold text-warn">Priority Growth Areas</h3>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-fg">
                  {report.growthAreas.map((g) => <li key={g}>{g}</li>)}
                </ul>
              </div>
            </div>
          </Card3D>

          <Card3D className="p-5" intensity={5}>
            <h2 className="text-lg font-semibold">90-Day Development Roadmap</h2>
            <div className="mt-4 space-y-3">
              {report.roadmap90Days.map((step) => (
                <div key={step.phase} className="rounded-xl border border-border bg-surface-2/60 p-3.5">
                  <p className="text-xs font-bold uppercase tracking-wider text-primary">{step.phase}</p>
                  <p className="mt-1 text-sm font-semibold text-fg">{step.focus}</p>
                  <p className="mt-1 text-xs text-muted">{step.milestone}</p>
                </div>
              ))}
            </div>
          </Card3D>
        </div>
      )}

      {tab === 'suggestions' && (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {MARKET_TRENDS.filter((t) => t.field === profile.preferredField || t.field === 'IT')
            .slice(0, 6)
            .map((t) => (
              <Card3D key={t.id} className="flex flex-col justify-between p-5" intensity={6}>
                <div>
                  <div className="flex items-center justify-between">
                    <Badge className="bg-primary-soft text-primary">{t.field}</Badge>
                    <Lightbulb className="h-4 w-4 text-primary" />
                  </div>
                  <h3 className="mt-3 text-base font-semibold text-fg">{t.role}</h3>
                  <p className="mt-1.5 text-xs text-muted">{t.outlook}</p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-xs font-medium text-ok">{t.demandGrowth}</span>
                  <Link to={`/career/interview?role=${encodeURIComponent(t.role)}`}>
                    <Button size="sm" variant="secondary">
                      <Mic className="mr-1 h-3.5 w-3.5" /> Practice
                    </Button>
                  </Link>
                </div>
              </Card3D>
            ))}
          <Card3D className="flex flex-col items-center justify-center p-6 text-center" intensity={6}>
            <Compass className="h-8 w-8 text-primary" />
            <p className="mt-2 font-semibold text-fg">Ready to match real roles?</p>
            <p className="mt-1 text-xs text-muted">Compare your skills & uploaded resume against curated openings.</p>
            <Link to="/career/opportunities" className="mt-3">
              <Button size="sm">Open Opportunities</Button>
            </Link>
          </Card3D>
        </div>
      )}
    </div>
  );
}
