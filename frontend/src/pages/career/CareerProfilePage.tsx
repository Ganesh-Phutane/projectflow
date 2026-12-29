import { Check, Copy, Download, Lock, Moon, Shield, Sun, Upload, UserCircle2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useAuth, useUser } from '@/auth/AuthContext';
import { useToast } from '@/components/toast';
import { Button, Field, Input, Select, Textarea } from '@/components/ui';
import { Card3D, Stage3D } from '@/components/ui/3d';
import { SECTORS, TIMEZONE_PRESETS, useCareerWorkspace } from '@/lib/career';
import { applyTheme, getSavedTheme, type ThemeMode } from '@/lib/theme';

const DB_NAME = 'pf_avatar_store';
const STORE_NAME = 'avatars';

async function saveAvatarToIDB(userId: string, dataUrl: string) {
  const req = indexedDB.open(DB_NAME, 1);
  req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
  req.onsuccess = () => {
    const tx = req.result.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(dataUrl, userId);
  };
}

async function loadAvatarFromIDB(userId: string): Promise<string | null> {
  return new Promise((resolve) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE_NAME);
    req.onerror = () => resolve(null);
    req.onsuccess = () => {
      const tx = req.result.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(userId);
      getReq.onsuccess = () => resolve((getReq.result as string) ?? null);
      getReq.onerror = () => resolve(null);
    };
  });
}

export function CareerProfilePage() {
  const user = useUser();
  const { signOut } = useAuth();
  const toast = useToast();
  const { workspace, updateProfile } = useCareerWorkspace();
  const { profile } = workspace;

  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const [preferredField, setPreferredField] = useState(profile.preferredField);
  const [headline, setHeadline] = useState(profile.headline || '');
  const [bio, setBio] = useState(profile.bio || '');
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl || '');
  const [portfolioUrl, setPortfolioUrl] = useState(profile.portfolioUrl || '');
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl || '');
  const [skillsText, setSkillsText] = useState(profile.skills.join(', '));
  const [rolesText, setRolesText] = useState(profile.targetRoles.join(', '));
  const [phone, setPhone] = useState(profile.phone || '');
  const [location, setLocation] = useState(profile.location || '');
  const [timezone, setTimezone] = useState(profile.timezone || 'Local');
  const [theme, setTheme] = useState<ThemeMode>(getSavedTheme());
  const [consent, setConsent] = useState(profile.consentPreferences);

  useEffect(() => {
    loadAvatarFromIDB(user.id).then(setAvatarUrl);
  }, [user.id]);

  const handleAvatarUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      toast.error('Photo must be 8 MB or smaller');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      setAvatarUrl(dataUrl);
      saveAvatarToIDB(user.id, dataUrl);
      toast.success('Profile photo saved locally in IndexedDB');
    };
    reader.readAsDataURL(file);
  };

  const copyId = async () => {
    await navigator.clipboard.writeText(user.id);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
    toast.success('User ID copied');
  };

  const saveAll = async (e: FormEvent) => {
    e.preventDefault();
    const skills = skillsText.split(',').map((s) => s.trim()).filter(Boolean);
    const targetRoles = rolesText.split(',').map((s) => s.trim()).filter(Boolean);
    applyTheme(theme);
    await updateProfile.mutateAsync({
      preferredField,
      headline,
      bio,
      linkedinUrl,
      portfolioUrl,
      githubUrl,
      skills,
      targetRoles,
      phone,
      location,
      timezone,
      themePreference: theme,
      consentPreferences: consent,
    });
    toast.success('Career profile & preferences saved');
  };

  const exportJson = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      ...workspace,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `projectflow-career-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Workspace JSON exported');
  };

  return (
    <div className="space-y-6">
      <Stage3D
        badge="Module 05 · Profile & Data Controls"
        title="Candidate Identity, Private Info & Workspace Controls"
        description="Manage your public portfolio links, core skills, private contact details, appearance theme, timezone, consent preferences, and full JSON data export."
      />

      <form onSubmit={saveAll} className="grid gap-6 lg:grid-cols-3">
        <Card3D className="space-y-4 p-5" intensity={4}>
          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img src={avatarUrl} alt={user.name} className="h-16 w-16 rounded-2xl border border-border object-cover shadow-3d" />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-primary/25 bg-primary-soft text-primary shadow-3d">
                <UserCircle2 className="h-8 w-8" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="truncate text-base font-semibold text-fg">{user.name}</p>
              <p className="truncate text-xs text-muted">{user.email}</p>
              <label className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-surface-2 px-2.5 py-1 text-xs font-medium text-fg hover:border-primary/40">
                <Upload className="h-3.5 w-3.5 text-primary" /> Upload photo
                <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleAvatarUpload} />
              </label>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-surface-2/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-muted">User ID</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <code className="truncate text-xs text-fg">{user.id}</code>
              <button type="button" onClick={copyId} className="rounded p-1 text-primary hover:bg-primary-soft" aria-label="Copy User ID">
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Field label="Appearance">
            {(p) => (
              <div className="grid grid-cols-3 gap-2" {...p}>
                {(['system', 'light', 'dark'] as ThemeMode[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => {
                      setTheme(m);
                      applyTheme(m);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-lg border py-2 text-xs font-medium capitalize ${
                      theme === m ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface-2 text-muted'
                    }`}
                  >
                    {m === 'dark' ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                    {m}
                  </button>
                ))}
              </div>
            )}
          </Field>

          <Field label="Timezone">
            {(p) => (
              <Select {...p} value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                {TIMEZONE_PRESETS.map((tz) => (
                  <option key={tz.id} value={tz.id}>{tz.label}</option>
                ))}
              </Select>
            )}
          </Field>

          <div className="space-y-2 border-t border-border pt-3">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <Shield className="h-3.5 w-3.5 text-primary" /> Data Processing Consent
            </p>
            {(
              [
                ['aiFeedback', 'AI Interview & Potential feedback'],
                ['resumeMatching', 'Resume-to-role skill matching'],
                ['analyticsOptIn', 'Personal progress analytics'],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-xs text-fg">
                <input
                  type="checkbox"
                  checked={consent[key]}
                  onChange={(e) => setConsent((prev) => ({ ...prev, [key]: e.target.checked }))}
                  className="accent-primary"
                />
                {label}
              </label>
            ))}
          </div>

          <div className="flex flex-col gap-2 border-t border-border pt-3">
            <Button type="button" variant="secondary" onClick={exportJson}>
              <Download className="mr-1.5 h-4 w-4" /> Export Full JSON
            </Button>
            <Button type="button" variant="danger" onClick={() => signOut()}>
              Sign out
            </Button>
          </div>
        </Card3D>

        <Card3D className="space-y-4 p-5 lg:col-span-2" intensity={4}>
          <h2 className="text-lg font-semibold">Professional Identity & Links</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Preferred sector">
              {(p) => (
                <Select {...p} value={preferredField} onChange={(e) => setPreferredField(e.target.value)}>
                  {SECTORS.map((s) => <option key={s} value={s}>{s}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Headline (private)">
              {(p) => <Input {...p} value={headline} onChange={(e) => setHeadline(e.target.value)} placeholder="e.g. Full-Stack Engineer · React & NestJS" />}
            </Field>
          </div>

          <Field label="About / Bio">
            {(p) => <Textarea {...p} rows={3} value={bio} onChange={(e) => setBio(e.target.value)} placeholder="Short narrative of your background and engineering focus..." />}
          </Field>

          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="LinkedIn URL">
              {(p) => <Input {...p} type="url" value={linkedinUrl} onChange={(e) => setLinkedinUrl(e.target.value)} placeholder="https://linkedin.com/in/..." />}
            </Field>
            <Field label="Portfolio URL">
              {(p) => <Input {...p} type="url" value={portfolioUrl} onChange={(e) => setPortfolioUrl(e.target.value)} placeholder="https://..." />}
            </Field>
            <Field label="GitHub URL">
              {(p) => <Input {...p} type="url" value={githubUrl} onChange={(e) => setGithubUrl(e.target.value)} placeholder="https://github.com/..." />}
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Core skills (comma-separated)">
              {(p) => <Input {...p} value={skillsText} onChange={(e) => setSkillsText(e.target.value)} />}
            </Field>
            <Field label="Target roles (comma-separated)">
              {(p) => <Input {...p} value={rolesText} onChange={(e) => setRolesText(e.target.value)} />}
            </Field>
          </div>

          <div className="rounded-xl border border-border bg-surface-2/60 p-4">
            <p className="mb-3 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted">
              <Lock className="h-3.5 w-3.5 text-primary" /> Private Contact Info
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Phone (private)">
                {(p) => <Input {...p} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 ..." />}
              </Field>
              <Field label="Location (private)">
                {(p) => <Input {...p} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Bengaluru, India" />}
              </Field>
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" loading={updateProfile.isPending}>Save Profile & Settings</Button>
          </div>
        </Card3D>
      </form>
    </div>
  );
}
