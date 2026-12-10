require('dotenv').config({ path: require('path').join(__dirname, '../.env') });
const BASE = process.env.BASE_URL || 'http://localhost:5000/api';

const call = async (method, path, { body, token, headers } = {}) => {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = {};
  try { data = await res.json(); } catch {}
  return { status: res.status, data };
};

const login = async (email) => (await call('POST', '/auth/login', { body: { email, password: 'password123' } })).data;
const balance = async (token) => (await call('GET', '/wallet', { token })).data.wallet.availableBalance;

(async () => {
  const client = await login('client1@demo.com');
  const v1 = await login('vendor1@demo.com');
  const v2 = await login('vendor2@demo.com');

  // Top up so repeated runs never run out of funds
  await call('POST', '/webhooks/deposit', {
    headers: { 'x-webhook-secret': process.env.WEBHOOK_SECRET },
    body: { email: 'client1@demo.com', amount: 1000000, bankReferenceId: 'TEST-' + Date.now() },
  });

  const AMOUNT = 1000000;
  const created = await call('POST', '/contracts', {
    token: client.token,
    body: {
      title: 'Concurrency test', vendorId: v1.user.id, subVendorId: v2.user.id, subVendorPercent: 20,
      milestones: [{ title: 'Race me', amount: AMOUNT }],
    },
  });
  const milestoneId = created.data.contract.milestones[0]._id;
  const fund = await call('POST', `/milestones/${milestoneId}/fund`, { token: client.token });
  if (fund.status !== 200) throw new Error('Funding failed: ' + fund.status);

  const v1Before = await balance(v1.token);
  const v2Before = await balance(v2.token);

  console.log('Firing 10 concurrent release requests...');
  const results = await Promise.all(
    Array.from({ length: 10 }, () => call('POST', `/milestones/${milestoneId}/release`, { token: client.token }))
  );
  const ok = results.filter((r) => r.status === 200).length;
  const conflict = results.filter((r) => r.status === 409).length;
  console.log('Statuses:', results.map((r) => r.status).join(', '));

  const fee = Math.floor((AMOUNT * 25) / 1000);
  const net = AMOUNT - fee;
  const sub = Math.floor((net * 20) / 100);
  const primary = net - sub;
  const v1Delta = (await balance(v1.token)) - v1Before;
  const v2Delta = (await balance(v2.token)) - v2Before;

  const checks = [
    ['exactly 1 request returned 200', ok === 1],
    ['exactly 9 requests returned 409', conflict === 9],
    [`vendor balance increased by exactly one payout (${primary})`, v1Delta === primary],
    [`sub-vendor balance increased by exactly one payout (${sub})`, v2Delta === sub],
  ];
  let pass = true;
  for (const [name, good] of checks) {
    console.log(good ? 'PASS' : 'FAIL', '-', name);
    if (!good) pass = false;
  }
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error(e); process.exit(1); });