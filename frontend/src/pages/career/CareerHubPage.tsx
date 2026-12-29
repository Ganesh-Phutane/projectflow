import { BookOpen, Bookmark, Briefcase, CheckCircle2, Compass, Mic, Plus, Rocket, Sparkles, Target, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useUser } from '@/auth/AuthContext';
import { useToast } from '@/components/toast';
import { Badge, Button, Dialog, Field, Input, Select, Textarea } from '@/components/ui';
import { Card3D, Ring3D, Stage3D, StatCube3D } from '@/components/ui/3d';
import { SECTORS, useCareerWorkspace, type GrowthGoalItem } from '@/lib/career';

export function CareerHubPage() {
  const user = useUser();
  const toast = useToast();
  const { workspace, updateProfile, createGoal, updateGoal, deleteGoal, createLearning, deleteLearning } = useCareerWorkspace();
  const { profile, resumes, applications, interviews, goals, learningActivities, savedOpportunities } = workspace;

  const [goalTab, setGoalTab] = useState<'All' | GrowthGoalItem['status']>('All');
  const [goalOpen, setGoalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState('');
  const [goalCategory, setGoalCategory] = useState('Skill Mastery');
  const [goalDate, setGoalDate] = useState('');
  const [goalNotes, setGoalNotes] = useState('');

  const [learnOpen, setLearnOpen] = useState(false);
  const [learnTitle, setLearnTitle] = useState('');
  const [learnType, setLearnType] = useState('Course');
  const [learnProvider, setLearnProvider] = useState('');
  const [learnHours, setLearnHours] = useState('2');
  const [learnDate, setLearnDate] = useState(new Date().toISOString().slice(0, 10));

  const [onboardSector, setOnboardSector] = useState(profile.preferredField || 'IT');

  const avgInterview =
    interviews.length > 0
      ? Math.round(interviews.reduce((s, i) => s + i.scores.overall, 0) / interviews.length)
      : profile.potentialReport?.overallScore ?? 74;

  const totalLearningHours = learningActivities.reduce((s, a) => s + (a.hours || 0), 0);
  const filteredGoals = goalTab === 'All' ? goals : goals.filter((g) => g.status === goalTab);

  const submitGoal = async (e: FormEvent) => {
    e.preventDefault();
    if (!goalTitle.trim()) return;
    await createGoal.mutateAsync({
      title: goalTitle.trim(),
      category: goalCategory,
      targetDate: goalDate || undefined,
      status: 'Planned',
      notes: goalNotes.trim() || undefined,
    });
    setGoalTitle('');
    setGoalNotes('');
    setGoalOpen(false);
    toast.success('Career milestone added');
  };

  const submitLearning = async (e: FormEvent) => {
    e.preventDefault();
    if (!learnTitle.trim()) return;
    await createLearning.mutateAsync({
      title: learnTitle.trim(),
      type: learnType,
      provider: learnProvider.trim() || 'Self-directed',
      hours: Number(learnHours) || 1,
      date: learnDate,
      status: 'Completed',
    });
    setLearnTitle('');
    setLearnProvider('');
    setLearnOpen(false);
    toast.success('Learning activity logged');
  };

  return (
    <div className="space-y-6">
      <Stage3D
        badge={`Career & Growth Hub · ${profile.preferredField}`}
        title={`Welcome back, ${user.name.split(' ')[0]}`}
        description="Your private 3D Career Command Hub — track capability readiness, practice AI interviews, manage PDF/XLSX resumes, and log career milestones alongside your ProjectFlow workspace."
        actions={
          <>
            <Link to="/career/discovery">
              <Button size="sm">
                <Compass className="mr-1.5 h-4 w-4" /> Career Discovery
              </Button>
            </Link>
            <Link to="/career/interview">
              <Button size="sm" variant="secondary">
                <Mic className="mr-1.5 h-4 w-4" /> Practice Interview
              </Button>
            </Link>
            <Link to="/career/opportunities">
              <Button size="sm" variant="secondary">
                <Briefcase className="mr-1.5 h-4 w-4" /> Opportunities ({applications.length})
              </Button>
            </Link>
          </>
        }
        rightVisual={<Ring3D value={avgInterview} label="Readiness" />}
      />

      {/* 3D Stat Cubes */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCube3D
          label="Capability Score"
          value={`${profile.potentialReport?.overallScore ?? avgInterview}%`}
          sublabel={profile.potentialReport ? 'AI Assessment verified' : 'Run AI Assessment to calibrate'}
          icon={<Sparkles className="h-5 w-5" />}
          accent="primary"
          progress={profile.potentialReport?.overallScore ?? avgInterview}
        />
        <StatCube3D
          label="Interview Sessions"
          value={interviews.length}
          sublabel={interviews.length ? `Latest: ${interviews[0].scores.overall}%` : '4 practice modes ready'}
          icon={<Mic className="h-5 w-5" />}
          accent="ok"
        />
        <StatCube3D
          label="Resumes & Apps"
          value={`${resumes.length} / ${applications.length}`}
          sublabel="PDF & XLSX · Frozen snapshots"
          icon={<Briefcase className="h-5 w-5" />}
          accent="warn"
        />
        <StatCube3D
          label="Learning Hours"
          value={`${totalLearningHours.toFixed(1)}h`}
          sublabel={`${learningActivities.length} logged activities`}
          icon={<BookOpen className="h-5 w-5" />}
          accent="primary"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Growth Goals */}
        <Card3D className="p-5 lg:col-span-2" intensity={4}>
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold">
                <Target className="h-4 w-4 text-primary" /> Personal Career Milestones
              </h2>
              <p className="text-xs text-muted">Plan and advance your career goals across Planned, In Progress, and Completed.</p>
            </div>
            <Button size="sm" onClick={() => setGoalOpen(true)}>
              <Plus className="mr-1 h-4 w-4" /> Add Goal
            </Button>
          </div>

          <div className="mt-3 flex flex-wrap gap-1.5">
            {(['All', 'Planned', 'In Progress', 'Completed'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setGoalTab(tab)}
                className={`rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  goalTab === tab ? 'bg-primary text-primary-fg shadow-sm' : 'bg-surface-2 text-muted hover:text-fg'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="mt-4 space-y-2.5">
            {filteredGoals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted">
                No milestones in this view yet. Add a goal to start tracking your 90-day trajectory.
              </div>
            ) : (
              filteredGoals.map((g) => (
                <div key={g.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/60 p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-fg">{g.title}</span>
                      <Badge className={g.status === 'Completed' ? 'bg-ok-soft text-ok' : g.status === 'In Progress' ? 'bg-primary-soft text-primary' : 'bg-surface-2 text-muted'}>{g.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {g.category} {g.targetDate ? `· Target ${g.targetDate}` : ''} {g.notes ? `· ${g.notes}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Select
                      aria-label="Goal status"
                      value={g.status}
                      onChange={(e) => updateGoal.mutate({ id: g.id, status: e.target.value as GrowthGoalItem['status'] })}
                      className="h-8 text-xs"
                    >
                      <option value="Planned">Planned</option>
                      <option value="In Progress">In Progress</option>
                      <option value="Completed">Completed</option>
                    </Select>
                    <button
                      onClick={() => deleteGoal.mutate(g.id)}
                      className="rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger"
                      aria-label="Delete goal"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </Card3D>

        {/* Saved & Applied Opportunities */}
        <Card3D className="p-5" intensity={4}>
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Bookmark className="h-4 w-4 text-primary" /> Saved & Applied
            </h2>
            <Link to="/career/opportunities" className="text-xs font-medium text-primary hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-3 space-y-2.5">
            {savedOpportunities.slice(0, 3).map((s) => (
              <div key={s.id} className="rounded-xl border border-border bg-surface-2/60 p-3">
                <p className="text-sm font-medium text-fg">{s.jobData.title}</p>
                <p className="text-xs text-muted">{s.jobData.companyName} · {s.jobData.workMode}</p>
              </div>
            ))}
            {applications.slice(0, 3).map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded-xl border border-primary/20 bg-primary-soft/40 p-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-fg">{a.jobTitle}</p>
                  <p className="text-xs text-muted">{a.companyName}</p>
                </div>
                <Badge className="bg-ok-soft text-ok">{a.status}</Badge>
              </div>
            ))}
            {savedOpportunities.length === 0 && applications.length === 0 && (
              <p className="py-6 text-center text-sm text-muted">Bookmark or apply to roles in Opportunities to see them here.</p>
            )}
          </div>
        </Card3D>
      </div>

      {/* Learning & Practice Log */}
      <Card3D className="p-5" intensity={3}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <CheckCircle2 className="h-4 w-4 text-primary" /> Courses, Projects & Practice Log
            </h2>
            <p className="text-xs text-muted">Track courses, side projects, and deliberate practice hours.</p>
          </div>
          <Button size="sm" onClick={() => setLearnOpen(true)}>
            <Plus className="mr-1 h-4 w-4" /> Log Activity
          </Button>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {learningActivities.length === 0 ? (
            <p className="col-span-full py-6 text-center text-sm text-muted">No learning activities logged yet.</p>
          ) : (
            learningActivities.map((act) => (
              <div key={act.id} className="flex items-start justify-between gap-2 rounded-xl border border-border bg-surface-2/60 p-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge className="bg-primary-soft text-primary">{act.type}</Badge>
                    <span className="text-xs text-muted">{act.hours}h · {act.date}</span>
                  </div>
                  <p className="mt-1.5 font-medium text-fg">{act.title}</p>
                  <p className="text-xs text-muted">{act.provider} · {act.status}</p>
                </div>
                <button
                  onClick={() => deleteLearning.mutate(act.id)}
                  className="rounded p-1 text-muted hover:text-danger"
                  aria-label="Delete learning activity"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </Card3D>

      {/* Add Goal Modal */}
      <Dialog open={goalOpen} onOpenChange={setGoalOpen} title="Add Career Milestone">
        <form onSubmit={submitGoal} className="space-y-4">
          <Field label="Goal title" required>
            {(p) => <Input {...p} value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="e.g. Complete 5 Technical Mock Interviews" />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Category">
              {(p) => (
                <Select {...p} value={goalCategory} onChange={(e) => setGoalCategory(e.target.value)}>
                  <option value="Skill Mastery">Skill Mastery</option>
                  <option value="Interview Readiness">Interview Readiness</option>
                  <option value="Portfolio Project">Portfolio Project</option>
                  <option value="Applications">Applications</option>
                </Select>
              )}
            </Field>
            <Field label="Target date">
              {(p) => <Input {...p} type="date" value={goalDate} onChange={(e) => setGoalDate(e.target.value)} />}
            </Field>
          </div>
          <Field label="Notes (optional)">
            {(p) => <Textarea {...p} value={goalNotes} onChange={(e) => setGoalNotes(e.target.value)} rows={2} />}
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setGoalOpen(false)}>Cancel</Button>
            <Button type="submit">Save Milestone</Button>
          </div>
        </form>
      </Dialog>

      {/* Add Learning Activity Modal */}
      <Dialog open={learnOpen} onOpenChange={setLearnOpen} title="Log Learning Activity">
        <form onSubmit={submitLearning} className="space-y-4">
          <Field label="Activity title" required>
            {(p) => <Input {...p} value={learnTitle} onChange={(e) => setLearnTitle(e.target.value)} placeholder="e.g. System Design Deep Dive" />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Type">
              {(p) => (
                <Select {...p} value={learnType} onChange={(e) => setLearnType(e.target.value)}>
                  <option value="Course">Course</option>
                  <option value="Project">Project</option>
                  <option value="Practice">Practice</option>
                  <option value="Certification">Certification</option>
                </Select>
              )}
            </Field>
            <Field label="Provider / Source">
              {(p) => <Input {...p} value={learnProvider} onChange={(e) => setLearnProvider(e.target.value)} placeholder="e.g. Coursera, GitHub" />}
            </Field>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Hours">
              {(p) => <Input {...p} type="number" step="0.5" min="0.5" value={learnHours} onChange={(e) => setLearnHours(e.target.value)} />}
            </Field>
            <Field label="Date">
              {(p) => <Input {...p} type="date" value={learnDate} onChange={(e) => setLearnDate(e.target.value)} />}
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setLearnOpen(false)}>Cancel</Button>
            <Button type="submit">Save Activity</Button>
          </div>
        </form>
      </Dialog>

      {/* First-Time Sector Onboarding Modal */}
      <Dialog open={!profile.onboarded} onOpenChange={() => {}} title="Welcome to Career & Growth Studio">
        <div className="space-y-4">
          <p className="text-sm text-muted">
            Confirm your primary industry sector to personalize market trends, AI interview prompts, and role matching inside ProjectFlow.
          </p>
          <Field label="Display name">
            {(p) => <Input {...p} value={user.name} disabled />}
          </Field>
          <Field label="Primary industry sector" required>
            {(p) => (
              <Select {...p} value={onboardSector} onChange={(e) => setOnboardSector(e.target.value)}>
                {SECTORS.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </Select>
            )}
          </Field>
          <div className="flex justify-end">
            <Button
              onClick={() => {
                updateProfile.mutate({ preferredField: onboardSector, onboarded: true });
                toast.success('Career Studio personalized!');
              }}
            >
              <Rocket className="mr-1.5 h-4 w-4" /> Enter Career Studio
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
