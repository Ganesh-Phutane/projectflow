import { Bookmark, Briefcase, Building2, CheckCircle2, FileSpreadsheet, FileText, Search, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useState, type ChangeEvent, type FormEvent } from 'react';
import { useToast } from '@/components/toast';
import { Badge, Button, Dialog, Field, Input, Select, Textarea } from '@/components/ui';
import { Card3D, Ring3D, Stage3D } from '@/components/ui/3d';
import {
  CURATED_OPPORTUNITIES,
  SECTORS,
  WORK_MODES,
  computeSkillMatch,
  extractResumeText,
  useCareerWorkspace,
  type OpportunityItem,
} from '@/lib/career';

type OppTab = 'matching' | 'internships' | 'recommendations' | 'readiness' | 'applications' | 'resumes';

export function OpportunitiesPage() {
  const toast = useToast();
  const { workspace, addResume, updateResume, deleteResume, applyOpportunity, toggleSaveOpportunity } = useCareerWorkspace();
  const { profile, resumes, applications, savedOpportunities } = workspace;

  const [tab, setTab] = useState<OppTab>('matching');
  const [sector, setSector] = useState<string>('ALL');
  const [workMode, setWorkMode] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [matchResumeId, setMatchResumeId] = useState<string>(resumes[0]?.id ?? '');

  const [overviewJob, setOverviewJob] = useState<OpportunityItem | null>(null);
  const [applyJob, setApplyJob] = useState<OpportunityItem | null>(null);
  const [applyNotes, setApplyNotes] = useState('');
  const [applyResumeId, setApplyResumeId] = useState(resumes[0]?.id ?? '');

  const [resumeTitle, setResumeTitle] = useState('');
  const [resumeNotes, setResumeNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [extractedText, setExtractedText] = useState('');
  const [editingResumeId, setEditingResumeId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editNotes, setEditNotes] = useState('');

  const activeResume = resumes.find((r) => r.id === matchResumeId) ?? resumes[0];
  const savedIds = new Set(savedOpportunities.map((s) => s.jobId));
  const appliedIds = new Set(applications.map((a) => a.jobId));

  const filterList = (items: OpportunityItem[]) =>
    items
      .filter((o) => {
        if (sector !== 'ALL' && o.field !== sector) return false;
        if (workMode !== 'ALL' && o.workMode !== workMode) return false;
        if (search.trim()) {
          const q = search.toLowerCase();
          return (
            o.title.toLowerCase().includes(q) ||
            o.companyName.toLowerCase().includes(q) ||
            o.requiredSkills.some((s) => s.toLowerCase().includes(q))
          );
        }
        return true;
      })
      .map((o) => ({ opp: o, match: computeSkillMatch(o, profile.skills, activeResume?.extractedText ?? '') }))
      .sort((a, b) => b.match.score - a.match.score);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await extractResumeText(file);
      setSelectedFile(file);
      setExtractedText(text);
      if (!resumeTitle) setResumeTitle(file.name.replace(/\.[^.]+$/, ''));
      toast.success(`Extracted ${text.length.toLocaleString()} chars from ${file.name}`);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const submitResume = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      toast.error('Select a PDF, XLSX, CSV, or TXT resume file');
      return;
    }
    await addResume.mutateAsync({
      title: resumeTitle.trim() || selectedFile.name,
      fileName: selectedFile.name,
      mimeType: selectedFile.type || 'application/octet-stream',
      fileSize: selectedFile.size,
      notes: resumeNotes.trim() || undefined,
      extractedText,
    });
    setSelectedFile(null);
    setResumeTitle('');
    setResumeNotes('');
    setExtractedText('');
    toast.success('Resume added to your library');
  };

  const submitApplication = async (e: FormEvent) => {
    e.preventDefault();
    if (!applyJob) return;
    const chosen = resumes.find((r) => r.id === applyResumeId);
    await applyOpportunity.mutateAsync({
      jobId: applyJob.id,
      jobTitle: applyJob.title,
      companyName: applyJob.companyName,
      field: applyJob.field,
      workMode: applyJob.workMode,
      location: applyJob.location,
      notes: applyNotes.trim() || undefined,
      resumeSnapshot: chosen
        ? {
            id: chosen.id,
            title: chosen.title,
            fileName: chosen.fileName,
            extractedText: chosen.extractedText,
            frozenAt: new Date().toISOString(),
          }
        : null,
    });
    setApplyJob(null);
    setApplyNotes('');
    toast.success('Application submitted with frozen resume snapshot');
  };

  const avgReadiness = Math.round(
    CURATED_OPPORTUNITIES.reduce((s, o) => s + computeSkillMatch(o, profile.skills, activeResume?.extractedText ?? '').score, 0) /
      CURATED_OPPORTUNITIES.length,
  );

  const renderOpportunityCards = (list: { opp: OpportunityItem; match: ReturnType<typeof computeSkillMatch> }[]) => (
    <div className="grid gap-4 md:grid-cols-2">
      {list.map(({ opp, match }) => (
        <Card3D key={opp.id} className="flex flex-col justify-between p-5" intensity={6}>
          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge className="bg-primary-soft text-primary">{opp.field}</Badge>
                <Badge className="bg-surface-2 text-muted">{opp.workMode}</Badge>
                {opp.isDemo && <Badge className="bg-warn-soft text-warn">Demo</Badge>}
              </div>
              <span className="rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-bold text-primary">
                {match.score}% Match
              </span>
            </div>

            <h3 className="mt-2.5 text-lg font-semibold text-fg">{opp.title}</h3>
            <p className="text-xs text-muted">
              {opp.companyName} · {opp.location} · {opp.experienceLevel} · {opp.openSeats} open seats
            </p>
            <p className="mt-2.5 text-sm text-muted">{opp.summary}</p>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {match.matched.map((s) => (
                <span key={s} className="rounded-md bg-ok-soft px-2 py-0.5 text-xs font-medium text-ok">{s} ✓</span>
              ))}
              {match.missing.map((s) => (
                <span key={s} className="rounded-md bg-surface-2 px-2 py-0.5 text-xs text-muted">{s}</span>
              ))}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <div className="flex items-center gap-2">
              <Button size="sm" variant="secondary" onClick={() => setOverviewJob(opp)}>
                <Building2 className="mr-1 h-3.5 w-3.5" /> Company overview
              </Button>
              <Button size="sm" variant="secondary" onClick={() => toggleSaveOpportunity.mutate(opp)}>
                <Bookmark className={`h-3.5 w-3.5 ${savedIds.has(opp.id) ? 'fill-primary text-primary' : ''}`} />
              </Button>
            </div>
            <Button
              size="sm"
              disabled={appliedIds.has(opp.id)}
              onClick={() => {
                setApplyResumeId(activeResume?.id ?? '');
                setApplyJob(opp);
              }}
            >
              {appliedIds.has(opp.id) ? 'Applied ✓' : 'Apply with Resume'}
            </Button>
          </div>
        </Card3D>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <Stage3D
        badge="Module 03 · Opportunities & Resume Intelligence"
        title="AI Job Matching, Internships & PDF/XLSX Resume Library"
        description="Match your skills and uploaded PDF/XLSX resumes against curated roles, inspect readiness signals, and submit applications with frozen resume snapshots."
        rightVisual={<Ring3D value={avgReadiness} label="Match Avg" />}
      />

      {/* 6 Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['matching', 'AI Job Matching'],
            ['internships', 'Internships'],
            ['recommendations', 'Career Recommendations'],
            ['readiness', 'Readiness Insights'],
            ['applications', `Applications (${applications.length})`],
            ['resumes', `Resumes (${resumes.length})`],
          ] as [OppTab, string][]
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`rounded-xl border px-3.5 py-2 text-sm font-medium transition-all ${
              tab === id ? 'border-primary bg-primary text-primary-fg shadow-3d' : 'border-border bg-surface text-muted hover:text-fg'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {(tab === 'matching' || tab === 'internships' || tab === 'recommendations') && (
        <div className="space-y-4">
          <Card3D className="p-4" intensity={3}>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <Field label="Sector">
                {(p) => (
                  <Select {...p} value={sector} onChange={(e) => setSector(e.target.value)}>
                    <option value="ALL">All Sectors (7)</option>
                    {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Work mode">
                {(p) => (
                  <Select {...p} value={workMode} onChange={(e) => setWorkMode(e.target.value)}>
                    <option value="ALL">All Modes</option>
                    {WORK_MODES.map((m) => <option key={m} value={m}>{m}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Match using resume">
                {(p) => (
                  <Select {...p} value={matchResumeId} onChange={(e) => setMatchResumeId(e.target.value)}>
                    <option value="">Profile skills only</option>
                    {resumes.map((r) => <option key={r.id} value={r.id}>{r.title}</option>)}
                  </Select>
                )}
              </Field>
              <Field label="Search role or company">
                {(p) => (
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
                    <Input {...p} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search..." className="pl-8" />
                  </div>
                )}
              </Field>
            </div>
          </Card3D>

          {tab === 'matching' && renderOpportunityCards(filterList(CURATED_OPPORTUNITIES.filter((o) => o.type === 'Job')))}
          {tab === 'internships' && renderOpportunityCards(filterList(CURATED_OPPORTUNITIES.filter((o) => o.type === 'Internship')))}
          {tab === 'recommendations' && renderOpportunityCards(filterList(CURATED_OPPORTUNITIES).slice(0, 4))}
        </div>
      )}

      {tab === 'readiness' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card3D className="p-5" intensity={4}>
            <h2 className="text-lg font-semibold">Role Readiness Signals</h2>
            <p className="mt-1 text-xs text-muted">Computed from your profile skills ({profile.skills.length}) and active resume snapshot.</p>
            <div className="mt-4 space-y-3">
              {filterList(CURATED_OPPORTUNITIES).map(({ opp, match }) => (
                <div key={opp.id} className="rounded-xl border border-border bg-surface-2/60 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-fg">{opp.title}</span>
                    <Badge className={match.score >= 70 ? 'bg-ok-soft text-ok' : 'bg-warn-soft text-warn'}>{match.score}% Ready</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {match.missing.length ? `Recommended upskilling: ${match.missing.join(', ')}` : 'All core skills matched!'}
                  </p>
                </div>
              ))}
            </div>
          </Card3D>

          <Card3D className="p-5" intensity={4}>
            <h2 className="text-lg font-semibold">Resume Intelligence Summary</h2>
            {activeResume ? (
              <div className="mt-3 space-y-3">
                <div className="flex items-center gap-2 rounded-xl border border-primary/25 bg-primary-soft/40 p-3">
                  <FileText className="h-5 w-5 text-primary" />
                  <div>
                    <p className="text-sm font-semibold text-fg">{activeResume.title}</p>
                    <p className="text-xs text-muted">{activeResume.fileName} · {activeResume.extractedText.length.toLocaleString()} extracted chars</p>
                  </div>
                </div>
                <p className="line-clamp-6 rounded-xl border border-border bg-surface-2 p-3 text-xs text-muted">
                  {activeResume.extractedText}
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted">Upload a PDF or XLSX resume in the Resumes tab to unlock resume-backed matching.</p>
            )}
          </Card3D>
        </div>
      )}

      {tab === 'applications' && (
        <Card3D className="p-5" intensity={3}>
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-lg font-semibold">Submitted Applications</h2>
              <p className="text-xs text-muted">Each application stores a frozen resume snapshot so later edits never alter past submissions.</p>
            </div>
            <ShieldCheck className="h-5 w-5 text-primary" />
          </div>
          <div className="mt-4 space-y-3">
            {applications.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No applications submitted yet.</p>
            ) : (
              applications.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface-2/60 p-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-fg">{a.jobTitle}</span>
                      <Badge className="bg-ok-soft text-ok">{a.status}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">
                      {a.companyName} · {a.workMode} · {a.location} · Applied {new Date(a.appliedAt).toLocaleDateString()}
                    </p>
                    {a.resumeSnapshot && (
                      <p className="mt-1 flex items-center gap-1 text-xs text-primary">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Frozen snapshot: {a.resumeSnapshot.title} ({a.resumeSnapshot.fileName})
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </Card3D>
      )}

      {tab === 'resumes' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card3D className="p-5" intensity={4}>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Upload className="h-4 w-4 text-primary" /> Upload PDF / XLSX Resume
            </h2>
            <p className="mt-1 text-xs text-muted">Supports PDF, XLSX, CSV, TXT (max 15 MB, up to 40,000 extracted chars).</p>
            <form onSubmit={submitResume} className="mt-4 space-y-3">
              <Field label="Resume file" required>
                {(p) => (
                  <Input
                    {...p}
                    type="file"
                    accept=".pdf,.xlsx,.xls,.csv,.txt,.md"
                    onChange={handleFileChange}
                  />
                )}
              </Field>
              <Field label="Title" required>
                {(p) => <Input {...p} value={resumeTitle} onChange={(e) => setResumeTitle(e.target.value)} placeholder="e.g. Full-Stack Resume 2026" />}
              </Field>
              <Field label="Notes (private)">
                {(p) => <Textarea {...p} rows={2} value={resumeNotes} onChange={(e) => setResumeNotes(e.target.value)} placeholder="Tailored for product engineering roles" />}
              </Field>
              <Button type="submit" className="w-full" loading={addResume.isPending}>
                Save to Resumes Library
              </Button>
            </form>
          </Card3D>

          <Card3D className="p-5 lg:col-span-2" intensity={4}>
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <Briefcase className="h-4 w-4 text-primary" /> Your Resumes Library
            </h2>
            <div className="mt-4 space-y-3">
              {resumes.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">No resumes uploaded yet.</p>
              ) : (
                resumes.map((r) => (
                  <div key={r.id} className="rounded-xl border border-border bg-surface-2/60 p-4">
                    {editingResumeId === r.id ? (
                      <div className="space-y-2">
                        <Input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} />
                        <Input value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Private notes" />
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            onClick={() => {
                              updateResume.mutate({ id: r.id, title: editTitle, notes: editNotes });
                              setEditingResumeId(null);
                              toast.success('Resume updated');
                            }}
                          >
                            Save
                          </Button>
                          <Button size="sm" variant="secondary" onClick={() => setEditingResumeId(null)}>Cancel</Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {r.fileName.toLowerCase().endsWith('.xlsx') ? (
                              <FileSpreadsheet className="h-4 w-4 text-ok" />
                            ) : (
                              <FileText className="h-4 w-4 text-primary" />
                            )}
                            <span className="font-semibold text-fg">{r.title}</span>
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {r.fileName} · {Math.round(r.fileSize / 1024)} KB · {r.extractedText.length.toLocaleString()} chars extracted
                          </p>
                          {r.notes && <p className="mt-1 text-xs text-fg">{r.notes}</p>}
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setEditingResumeId(r.id);
                              setEditTitle(r.title);
                              setEditNotes(r.notes ?? '');
                            }}
                          >
                            Edit
                          </Button>
                          <button
                            onClick={() => deleteResume.mutate(r.id)}
                            className="rounded-md p-1.5 text-muted hover:bg-danger-soft hover:text-danger"
                            aria-label="Delete resume"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card3D>
        </div>
      )}

      {/* Company Overview Modal */}
      <Dialog open={!!overviewJob} onOpenChange={(o) => !o && setOverviewJob(null)} title={overviewJob?.companyName ?? 'Company Overview'}>
        {overviewJob && (
          <div className="space-y-3 text-sm">
            <p className="text-muted">{overviewJob.companyOverview}</p>
            <div>
              <p className="font-semibold text-fg">Role: {overviewJob.title}</p>
              <p className="text-xs text-muted">{overviewJob.location} · {overviewJob.workMode} · {overviewJob.openSeats} open seats</p>
            </div>
            <div>
              <p className="font-semibold text-fg">Qualifications</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-muted">
                {overviewJob.qualifications.map((q) => <li key={q}>{q}</li>)}
              </ul>
            </div>
          </div>
        )}
      </Dialog>

      {/* Apply Modal */}
      <Dialog open={!!applyJob} onOpenChange={(o) => !o && setApplyJob(null)} title={`Apply: ${applyJob?.title ?? ''}`}>
        <form onSubmit={submitApplication} className="space-y-4">
          <p className="text-xs text-muted">
            Your selected resume will be stored as a frozen snapshot inside this application record.
          </p>
          <Field label="Attach resume snapshot">
            {(p) => (
              <Select {...p} value={applyResumeId} onChange={(e) => setApplyResumeId(e.target.value)}>
                <option value="">No resume attached</option>
                {resumes.map((r) => <option key={r.id} value={r.id}>{r.title} ({r.fileName})</option>)}
              </Select>
            )}
          </Field>
          <Field label="Application note (optional)">
            {(p) => <Textarea {...p} rows={3} value={applyNotes} onChange={(e) => setApplyNotes(e.target.value)} placeholder="Why this role fits your trajectory..." />}
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setApplyJob(null)}>Cancel</Button>
            <Button type="submit" loading={applyOpportunity.isPending}>Submit Application</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
