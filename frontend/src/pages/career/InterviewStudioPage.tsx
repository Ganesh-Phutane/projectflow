import { Award, CheckCircle2, History, Mic, MicOff, Play, ShieldCheck, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useToast } from '@/components/toast';
import { Badge, Button, Field, Input, Select, Textarea } from '@/components/ui';
import { Card3D, Ring3D, Stage3D, StatCube3D } from '@/components/ui/3d';
import {
  evaluateInterviewAnswers,
  getInterviewQuestions,
  useCareerWorkspace,
  type InterviewMode,
  type InterviewSessionItem,
} from '@/lib/career';

const MODE_META: { id: InterviewMode; title: string; subtitle: string }[] = [
  { id: 'general', title: 'Mock Interview', subtitle: 'General role & problem-solving' },
  { id: 'voice', title: 'Voice-Based Interview', subtitle: 'Live mic transcript & voice readout' },
  { id: 'technical', title: 'Technical Interview', subtitle: 'Architecture, trade-offs & debugging' },
  { id: 'behavioral', title: 'Behavioral Practice', subtitle: 'STAR-method ownership & impact' },
];

export function InterviewStudioPage() {
  const [params] = useSearchParams();
  const toast = useToast();
  const { workspace, saveInterview } = useCareerWorkspace();
  const { interviews, resumes, profile } = workspace;

  const [mode, setMode] = useState<InterviewMode>('general');
  const [targetRole, setTargetRole] = useState(params.get('role') || profile.targetRoles[0] || 'Full-Stack Product Engineer');
  const [companyName, setCompanyName] = useState('Target Studio');
  const [selectedResumeId, setSelectedResumeId] = useState(resumes[0]?.id ?? '');
  const [voiceReadout, setVoiceReadout] = useState(true);

  const [activeQuestions, setActiveQuestions] = useState<{ question: string; sample: string }[] | null>(null);
  const [stepIndex, setStepIndex] = useState(0);
  const [currentAnswer, setCurrentAnswer] = useState('');
  const [recordedTurns, setRecordedTurns] = useState<{ question: string; answer: string; sample: string }[]>([]);
  const [listening, setListening] = useState(false);
  const [activeReport, setActiveReport] = useState<InterviewSessionItem | null>(interviews[0] ?? null);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (!activeReport && interviews.length > 0) setActiveReport(interviews[0]);
  }, [interviews, activeReport]);

  const speak = (text: string) => {
    if (!voiceReadout || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.rate = 1;
    window.speechSynthesis.speak(utter);
  };

  const startSession = () => {
    const qs = getInterviewQuestions(mode, targetRole);
    setActiveQuestions(qs);
    setStepIndex(0);
    setRecordedTurns([]);
    setCurrentAnswer('');
    if (mode === 'voice') speak(qs[0].question);
  };

  const toggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const SpeechRec = (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      toast.error('Browser voice recognition is unavailable here — type your answer below.');
      return;
    }

    const rec = new SpeechRec() as {
      continuous: boolean;
      interimResults: boolean;
      lang: string;
      onresult: (e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-US';
    rec.onresult = (e) => {
      const text = Array.from(e.results)
        .map((r) => r[0].transcript)
        .join(' ');
      setCurrentAnswer(text);
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
    recognitionRef.current = rec;
    setListening(true);
  };

  const nextQuestion = async () => {
    if (!activeQuestions) return;
    recognitionRef.current?.stop();
    setListening(false);

    const updated = [...recordedTurns, { ...activeQuestions[stepIndex], answer: currentAnswer }];
    setRecordedTurns(updated);
    setCurrentAnswer('');

    if (stepIndex + 1 < activeQuestions.length) {
      const nextIdx = stepIndex + 1;
      setStepIndex(nextIdx);
      if (mode === 'voice') speak(activeQuestions[nextIdx].question);
      return;
    }

    const evaluated = evaluateInterviewAnswers(updated, mode);
    const created = await saveInterview.mutateAsync({
      jobTitle: targetRole.trim() || 'Target Role',
      companyName: companyName.trim() || 'Target Studio',
      interviewMode: mode,
      resumeId: selectedResumeId || undefined,
      ...evaluated,
    });
    setActiveQuestions(null);
    setActiveReport(created);
    toast.success(`Session evaluated: ${created.scores.overall}% overall`);
  };

  const avgScores = interviews.length
    ? {
        clarity: Math.round(interviews.reduce((s, i) => s + i.scores.clarity, 0) / interviews.length),
        pace: Math.round(interviews.reduce((s, i) => s + i.scores.pace, 0) / interviews.length),
        technicalDepth: Math.round(interviews.reduce((s, i) => s + i.scores.technicalDepth, 0) / interviews.length),
        structure: Math.round(interviews.reduce((s, i) => s + i.scores.structure, 0) / interviews.length),
      }
    : null;

  const chartData = [...interviews]
    .reverse()
    .map((s, idx) => ({
      session: `#${idx + 1}`,
      overall: s.scores.overall,
      clarity: s.scores.clarity,
      structure: s.scores.structure,
    }));

  return (
    <div className="space-y-6">
      <Stage3D
        badge="Module 02 · AI Practice & Interview Studio"
        title="4-Mode Interview Practice & Bias-Free Rubric Analytics"
        description="Practice Mock, Voice-Based, Technical, and Behavioral STAR interviews with optional resume context, filler-word tracking, sample strong answers, and score progression."
        rightVisual={<Ring3D value={activeReport?.scores.overall ?? 80} label="Latest" />}
      />

      {/* 4 Practice Mode Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MODE_META.map((m) => (
          <Card3D
            key={m.id}
            intensity={8}
            onClick={() => !activeQuestions && setMode(m.id)}
            className={`p-4 ${mode === m.id ? 'border-primary bg-primary-soft/50' : ''}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold text-fg">{m.title}</span>
              {m.id === 'voice' ? <Mic className="h-4 w-4 text-primary" /> : <Sparkles className="h-4 w-4 text-primary" />}
            </div>
            <p className="mt-1 text-xs text-muted">{m.subtitle}</p>
          </Card3D>
        ))}
      </div>

      {/* Session Setup or Active Q&A */}
      {!activeQuestions ? (
        <Card3D className="p-5" intensity={4}>
          <div className="grid gap-4 md:grid-cols-4">
            <Field label="Target role" required>
              {(p) => <Input {...p} value={targetRole} onChange={(e) => setTargetRole(e.target.value)} />}
            </Field>
            <Field label="Company / context">
              {(p) => <Input {...p} value={companyName} onChange={(e) => setCompanyName(e.target.value)} />}
            </Field>
            <Field label="Resume context (optional)">
              {(p) => (
                <Select {...p} value={selectedResumeId} onChange={(e) => setSelectedResumeId(e.target.value)}>
                  <option value="">None (Role-only prompts)</option>
                  {resumes.map((r) => (
                    <option key={r.id} value={r.id}>{r.title}</option>
                  ))}
                </Select>
              )}
            </Field>
            <div className="flex items-end gap-2">
              {mode === 'voice' && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setVoiceReadout((v) => !v)}
                  title="Toggle voice readout"
                >
                  {voiceReadout ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </Button>
              )}
              <Button className="flex-1" onClick={startSession}>
                <Play className="mr-1.5 h-4 w-4" /> {mode === 'voice' ? 'Start voice interview' : 'Practice now'}
              </Button>
            </div>
          </div>
        </Card3D>
      ) : (
        <Card3D className="border-primary/40 p-6" intensity={3}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge className="bg-primary-soft text-primary">
              Question {stepIndex + 1} of {activeQuestions.length} · {mode.toUpperCase()}
            </Badge>
            <div className="flex items-center gap-2">
              {mode === 'voice' && (
                <Button size="sm" variant="secondary" onClick={() => setVoiceReadout((v) => !v)}>
                  {voiceReadout ? <Volume2 className="mr-1 h-4 w-4" /> : <VolumeX className="mr-1 h-4 w-4" />}
                  Voice readout {voiceReadout ? 'on' : 'off'}
                </Button>
              )}
              <Button size="sm" variant="secondary" onClick={() => setActiveQuestions(null)}>
                Cancel
              </Button>
            </div>
          </div>

          <h2 className="mt-4 text-lg font-semibold text-fg">{activeQuestions[stepIndex].question}</h2>

          <div className="mt-4 space-y-3">
            <Textarea
              rows={5}
              value={currentAnswer}
              onChange={(e) => setCurrentAnswer(e.target.value)}
              placeholder="Speak using the microphone button or type your answer here..."
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Button type="button" variant={listening ? 'danger' : 'secondary'} onClick={toggleMic}>
                {listening ? <MicOff className="mr-1.5 h-4 w-4" /> : <Mic className="mr-1.5 h-4 w-4" />}
                {listening ? 'Stop microphone' : 'Answer with voice'}
              </Button>
              <Button onClick={nextQuestion} loading={saveInterview.isPending}>
                {stepIndex + 1 < activeQuestions.length ? 'Next Question' : 'Finish & Evaluate'}
              </Button>
            </div>
          </div>
        </Card3D>
      )}

      {/* Evaluation & Performance Dashboard */}
      {activeReport && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCube3D label="Overall Score" value={`${activeReport.scores.overall}%`} icon={<Award className="h-5 w-5" />} accent="primary" progress={activeReport.scores.overall} />
            <StatCube3D label="Clarity" value={`${activeReport.scores.clarity}/100`} icon={<CheckCircle2 className="h-5 w-5" />} accent="ok" progress={activeReport.scores.clarity} />
            <StatCube3D label="Pace & Structure" value={`${activeReport.scores.pace} / ${activeReport.scores.structure}`} icon={<Sparkles className="h-5 w-5" />} accent="primary" />
            <StatCube3D label="Filler Words" value={activeReport.scores.fillerWordCount} sublabel="um, uh, like, basically" icon={<Mic className="h-5 w-5" />} accent={activeReport.scores.fillerWordCount > 3 ? 'warn' : 'ok'} />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card3D className="p-5 lg:col-span-2" intensity={4}>
              <h3 className="text-base font-semibold">Communication Feedback & Sample Strong Answers</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-ok/25 bg-ok-soft/40 p-3.5">
                  <p className="text-xs font-semibold uppercase text-ok">Strengths</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-fg">
                    {activeReport.feedback.strengths.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </div>
                <div className="rounded-xl border border-warn/25 bg-warn-soft/40 p-3.5">
                  <p className="text-xs font-semibold uppercase text-warn">Improvements</p>
                  <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs text-fg">
                    {activeReport.feedback.improvements.map((s) => <li key={s}>{s}</li>)}
                  </ul>
                </div>
              </div>

              <div className="mt-4 flex items-start gap-2 rounded-xl border border-primary/20 bg-primary-soft/40 p-3 text-xs text-fg">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                <span>{activeReport.feedback.fairnessNote}</span>
              </div>

              <div className="mt-4 space-y-3">
                {activeReport.transcript.map((t, idx) => (
                  <div key={idx} className="rounded-xl border border-border bg-surface-2/60 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-fg">Q{idx + 1}: {t.question}</p>
                      <Badge className="bg-primary-soft text-primary">{t.score}%</Badge>
                    </div>
                    <p className="mt-1.5 text-xs text-muted"><strong className="text-fg">Your answer:</strong> {t.answer}</p>
                    <p className="mt-1.5 text-xs text-ok"><strong>Sample strong answer:</strong> {t.sampleStrongAnswer}</p>
                  </div>
                ))}
              </div>
            </Card3D>

            <div className="space-y-6">
              <Card3D className="p-5" intensity={4}>
                <h3 className="text-base font-semibold">Score Progression</h3>
                {chartData.length > 0 ? (
                  <div className="mt-3 h-48">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={chartData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--border))" />
                        <XAxis dataKey="session" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Line type="monotone" dataKey="overall" stroke="rgb(var(--primary))" strokeWidth={2.5} dot={{ r: 4 }} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-muted">Complete sessions to plot your progression.</p>
                )}

                {avgScores && (
                  <div className="mt-4 space-y-1.5 border-t border-border pt-3 text-xs">
                    <p className="font-semibold text-fg">Average rubric dimensions (out of 10)</p>
                    <div className="flex justify-between"><span>Clarity</span><strong>{(avgScores.clarity / 10).toFixed(1)}</strong></div>
                    <div className="flex justify-between"><span>Pace</span><strong>{(avgScores.pace / 10).toFixed(1)}</strong></div>
                    <div className="flex justify-between"><span>Technical Depth</span><strong>{(avgScores.technicalDepth / 10).toFixed(1)}</strong></div>
                    <div className="flex justify-between"><span>Structure</span><strong>{(avgScores.structure / 10).toFixed(1)}</strong></div>
                  </div>
                )}
              </Card3D>

              <Card3D className="p-5" intensity={4}>
                <h3 className="flex items-center gap-2 text-base font-semibold">
                  <History className="h-4 w-4 text-primary" /> Session History
                </h3>
                <div className="mt-3 space-y-2">
                  {interviews.map((s) => (
                    <button
                      key={s.id}
                      onClick={() => setActiveReport(s)}
                      className={`w-full rounded-xl border p-3 text-left transition-colors ${
                        activeReport?.id === s.id ? 'border-primary bg-primary-soft/40' : 'border-border bg-surface-2/50 hover:border-primary/40'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-fg">{s.jobTitle}</span>
                        <Badge className="bg-primary-soft text-primary">{s.scores.overall}%</Badge>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {s.companyName} · {s.interviewMode} · {new Date(s.createdAt).toLocaleDateString()}
                      </p>
                    </button>
                  ))}
                </div>
              </Card3D>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
