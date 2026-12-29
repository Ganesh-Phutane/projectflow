/**
 * Rate limiting on authentication endpoints (PRD section 11). Uses a low limit, which has to be in
 * the environment BEFORE the app modules are first imported, hence the dynamic imports.
 */
describe('Rate limiting on authentication endpoints', () => {
  let t: import('../helpers/app').TestApp;
  let email: string;
  const PASSWORD = 'Test-Password-123';

  beforeAll(async () => {
    process.env.THROTTLE_AUTH_LIMIT = '5';
    const { createApp } = await import('../helpers/app');
    const { hashPassword } = await import('../../src/common/password');
    t = await createApp();
    // Create the account directly in the database: going through the invitation API would itself
    // hit the (deliberately tiny) limit under test.
    const stamp = Date.now();
    const org = await t.prisma.organization.create({ data: { name: `RateCo ${stamp}`, slug: `rateco-${stamp}` } });
    email = `rate.${stamp}@pf.test`;
    await t.prisma.user.create({ data: { email, name: 'Rate Tester', role: 'MEMBER', organizationId: org.id, passwordHash: await hashPassword(PASSWORD) } });
  });
  afterAll(() => t.close());

  it('throttles repeated login attempts with 429 and a Retry-After header', async () => {
    const statuses: number[] = [];
    for (let i = 0; i < 8; i++) {
      const res = await t.c.post('/auth/login', null, { email, password: `Wrong-Password-${i}` });
      statuses.push(res.status);
      if (res.status === 429) expect(res.headers['retry-after']).toBeDefined();
    }
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses.slice(5)).toEqual([429, 429, 429]);
    const blocked = await t.c.post('/auth/login', null, { email, password: PASSWORD }); // even the right password is refused while throttled
    expect(blocked.status).toBe(429);
    expect(blocked.body).toMatchObject({ statusCode: 429 });
  });

  it('throttles password-reset and invitation endpoints independently of login', async () => {
    const forgot: number[] = [];
    for (let i = 0; i < 7; i++) forgot.push((await t.c.post('/auth/forgot-password', null, { email })).status);
    expect(forgot.slice(0, 5).every((s) => s === 200)).toBe(true);
    expect(forgot.slice(5).every((s) => s === 429)).toBe(true);

    const probe: number[] = [];
    for (let i = 0; i < 7; i++) probe.push((await t.c.get(`/auth/invitations/${'a'.repeat(43)}`)).status);
    expect(probe.slice(0, 5).every((s) => s === 404)).toBe(true); // guessing invitation tokens is rate limited
    expect(probe.slice(5).every((s) => s === 429)).toBe(true);
  });

  it('does not throttle normal API traffic at the auth limit', async () => {
    // the global limit is far higher; authenticated reads keep working while login is throttled
    const t2 = await t.c.get('/auth/me', null);
    expect(t2.status).toBe(401); // unauthenticated, but not 429
  });
});
