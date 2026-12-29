import { hashToken } from '../../src/common/tokens';
import { createApp, TestApp } from '../helpers/app';
import { Actor, buildOrg, inviteUser, loginToken, PASSWORD, seedSuperAdmin, Team, uniq } from '../helpers/world';

const cookieOf = (res: { headers: Record<string, unknown> }): string => {
  const raw = (res.headers['set-cookie'] as string[] | undefined)?.find((c) => c.startsWith('pf_refresh='));
  if (!raw) throw new Error('No refresh cookie was set');
  return raw.split(';')[0]!; // pf_refresh=<value>
};
const valueOf = (cookie: string) => cookie.split('=')[1]!;

describe('Authentication & sessions (login, logout, refresh rotation, reset, invitations)', () => {
  let t: TestApp;
  let sa: Actor;
  let team: Team;

  beforeAll(async () => {
    t = await createApp();
    sa = await seedSuperAdmin(t);
    team = await buildOrg(t, sa, 'AuthCo');
  });
  afterAll(() => t.close());

  const login = (email: string, password = PASSWORD) => t.c.post('/auth/login', null, { email, password });
  const refresh = (cookie: string, csrf = true) => {
    const r = t.c.raw().post('/api/auth/refresh').set('Cookie', cookie);
    return csrf ? r.set('X-PF-CSRF', '1') : r;
  };

  it('login returns an access token; the refresh token is only ever an httpOnly SameSite=Strict cookie', async () => {
    const res = await login(team.alice.email).expect(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.refreshToken).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain('pf_refresh');
    const raw = (res.headers['set-cookie'] as unknown as string[]).find((c) => c.startsWith('pf_refresh='))!;
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/SameSite=Strict/i);
    expect(raw).toMatch(/Path=\/api\/auth/i);
    expect(res.body.user).toMatchObject({ email: team.alice.email, role: 'MEMBER' });
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  it('wrong password and unknown e-mail get the same generic 401 (no account enumeration)', async () => {
    const a = await login(team.alice.email, 'Wrong-Password-1').expect(401);
    const b = await login(`nobody.${uniq()}@pf.test`).expect(401);
    expect(a.body.message).toBe('Invalid email or password');
    expect(b.body.message).toBe(a.body.message);
  });

  it('passwords are stored as scrypt hashes, never in clear text', async () => {
    const row = await t.prisma.user.findUniqueOrThrow({ where: { id: team.alice.id } });
    expect(row.passwordHash).toMatch(/^scrypt\$/);
    expect(row.passwordHash).not.toContain(PASSWORD);
  });

  it('/auth/me needs a valid token', async () => {
    await t.c.get('/auth/me').expect(401);
    const me = await t.c.get('/auth/me', team.alice.token).expect(200);
    expect(me.body).toMatchObject({ email: team.alice.email, organizationId: team.orgId });
  });

  describe('refresh-token rotation', () => {
    it('requires the CSRF header and a cookie', async () => {
      const l = await login(team.alice.email);
      await refresh(cookieOf(l), false).expect(403); // no X-PF-CSRF
      await t.c.raw().post('/api/auth/refresh').set('X-PF-CSRF', '1').expect(401); // no cookie
    });

    it('issues a new access token and a NEW refresh cookie each time', async () => {
      const l = await login(team.alice.email);
      const c1 = cookieOf(l);
      const r = await refresh(c1).expect(200);
      const c2 = cookieOf(r);
      expect(valueOf(c2)).not.toBe(valueOf(c1));
      expect(r.body.accessToken).toEqual(expect.any(String));
      await t.c.get('/auth/me', r.body.accessToken).expect(200);
    });

    it('replaying a just-rotated token (two tabs racing) fails softly without killing the session', async () => {
      const l = await login(team.alice.email);
      const c1 = cookieOf(l);
      const c2 = cookieOf(await refresh(c1).expect(200));
      await refresh(c1).expect(401); // replay inside the grace window
      await refresh(c2).expect(200); // the legitimate holder keeps working
    });

    it('replaying an OLD rotated token is treated as theft and revokes the whole token family', async () => {
      const l = await login(team.alice.email);
      const c1 = cookieOf(l);
      const c2 = cookieOf(await refresh(c1).expect(200));
      // age the rotation beyond the grace window
      await t.prisma.refreshToken.update({ where: { tokenHash: hashToken(valueOf(c1)) }, data: { revokedAt: new Date(Date.now() - 60_000) } });
      await refresh(c1).expect(401);
      await refresh(c2).expect(401); // c2 belonged to the same family, so it is dead too
      const audit = await t.prisma.auditLog.count({ where: { action: 'auth.refresh_reuse_detected', actorId: team.alice.id } });
      expect(audit).toBeGreaterThan(0);
    });

    it('rejects an expired refresh token', async () => {
      const l = await login(team.alice.email);
      const c = cookieOf(l);
      await t.prisma.refreshToken.update({ where: { tokenHash: hashToken(valueOf(c)) }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await refresh(c).expect(401);
    });
  });

  describe('logout', () => {
    it('revokes the session server-side and requires the CSRF header', async () => {
      const l = await login(team.bob.email);
      const c = cookieOf(l);
      await t.c.raw().post('/api/auth/logout').set('Cookie', c).expect(403);
      await t.c.raw().post('/api/auth/logout').set('Cookie', c).set('X-PF-CSRF', '1').expect(204);
      await refresh(c).expect(401);
    });
  });

  describe('account lifecycle', () => {
    it('a deactivated user is locked out immediately, even with a still-valid access token', async () => {
      const victim = await inviteUser(t, team.admin, 'MEMBER', 'Temp Worker');
      await t.c.get('/auth/me', victim.token).expect(200);
      await t.c.patch(`/users/${victim.id}`, team.admin.token, { isActive: false }).expect(200);
      await t.c.get('/auth/me', victim.token).expect(401);
      await login(victim.email).expect(401);
      await t.c.patch(`/users/${victim.id}`, team.admin.token, { isActive: true }).expect(200);
      await login(victim.email).expect(200);
    });

    it('an invited user cannot sign in before accepting the invitation', async () => {
      const email = `pending.${uniq()}@pf.test`;
      await t.c.post('/users/invitations', team.admin.token, { email, name: 'Pending Person', role: 'MEMBER' }).expect(201);
      await login(email).expect(401);
      await login(email, 'Anything-123456').expect(401);
    });
  });

  describe('invitations', () => {
    it('shows the invited e-mail on the accept page, works once, and enforces the password policy', async () => {
      const email = `newbie.${uniq()}@pf.test`;
      await t.c.post('/users/invitations', team.admin.token, { email, name: 'New Hire', role: 'MEMBER' }).expect(201);
      const token = t.mail.tokenFor(email);

      const info = await t.c.get(`/auth/invitations/${token}`).expect(200);
      expect(info.body).toMatchObject({ email, role: 'MEMBER' });

      const weak = await t.c.post('/auth/accept-invite', null, { token, password: 'short1' }).expect(400);
      expect(weak.body.details).toBeDefined();
      await t.c.post('/auth/accept-invite', null, { token, password: 'allletterspassword' }).expect(400); // no digit

      await t.c.post('/auth/accept-invite', null, { token, name: 'New Hire', password: PASSWORD }).expect(201);
      await t.c.post('/auth/accept-invite', null, { token, password: PASSWORD }).expect(400); // single use
      await t.c.get(`/auth/invitations/${token}`).expect(404);
    });

    it('an expired invitation cannot be accepted', async () => {
      const email = `late.${uniq()}@pf.test`;
      await t.c.post('/users/invitations', team.admin.token, { email, name: 'Late Joiner', role: 'MEMBER' }).expect(201);
      const token = t.mail.tokenFor(email);
      await t.prisma.invitation.updateMany({ where: { tokenHash: hashToken(token) }, data: { expiresAt: new Date(Date.now() - 1000) } });
      await t.c.post('/auth/accept-invite', null, { token, password: PASSWORD }).expect(400);
    });

    it('re-sending an invitation invalidates the previous link', async () => {
      const email = `resend.${uniq()}@pf.test`;
      const inv = await t.c.post('/users/invitations', team.admin.token, { email, name: 'Resend Me', role: 'MEMBER' }).expect(201);
      const first = t.mail.tokenFor(email);
      await t.c.post(`/users/${inv.body.user.id}/resend-invite`, team.admin.token).expect(201);
      const second = t.mail.tokenFor(email);
      expect(second).not.toBe(first);
      await t.c.post('/auth/accept-invite', null, { token: first, password: PASSWORD }).expect(400);
      await t.c.post('/auth/accept-invite', null, { token: second, password: PASSWORD }).expect(201);
    });
  });

  describe('forgot / reset password', () => {
    it('answers identically for known and unknown e-mails, and only mails real accounts', async () => {
      const known = await t.c.post('/auth/forgot-password', null, { email: team.lead.email }).expect(200);
      const unknown = await t.c.post('/auth/forgot-password', null, { email: `ghost.${uniq()}@pf.test` }).expect(200);
      expect(known.body).toEqual(unknown.body);
      expect(t.mail.to(team.lead.email).some((m) => /reset/i.test(m.subject))).toBe(true);
    });

    it('resets the password once, signs out other sessions, and rejects reuse', async () => {
      const user = await inviteUser(t, team.admin, 'MEMBER', 'Forgetful Fran');
      const session = await login(user.email).expect(200);
      const oldCookie = cookieOf(session);

      await t.c.post('/auth/forgot-password', null, { email: user.email }).expect(200);
      const token = t.mail.tokenFor(user.email);
      await t.c.post('/auth/reset-password', null, { token, password: 'Brand-New-Pass-9' }).expect(204);

      await login(user.email).expect(401); // old password
      await login(user.email, 'Brand-New-Pass-9').expect(200);
      await refresh(oldCookie).expect(401); // pre-reset session was revoked
      await t.c.post('/auth/reset-password', null, { token, password: 'Another-Pass-10' }).expect(400); // single use
      await t.c.post('/auth/reset-password', null, { token: 'x'.repeat(40), password: 'Another-Pass-10' }).expect(400);
    });
  });

  it('an access token is rejected after the user is removed from circulation (role changes apply instantly)', async () => {
    const u = await inviteUser(t, team.admin, 'MEMBER', 'Role Changer');
    await t.c.post('/projects', u.token, { name: 'x' }).expect(403); // members cannot create projects
    await t.c.patch(`/users/${u.id}`, team.admin.token, { role: 'PROJECT_MANAGER' }).expect(200);
    // same token, new privileges: the guard re-reads the role from the database on every request
    const res = await t.c.post('/projects', u.token, { name: 'x' });
    expect(res.status).toBe(400); // passes the role check, fails validation instead of 403
    expect(await loginToken(t, u.email)).toEqual(expect.any(String));
  });
});
