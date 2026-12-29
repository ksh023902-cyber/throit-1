import test from 'node:test';
import assert from 'node:assert/strict';
import 'reflect-metadata'; // x509보다 먼저
import { Extension, X509CertificateGenerator, type X509Certificate } from '@peculiar/x509';
import { PRODUCTS, replaces, toRow, verifyJws, type Transaction } from '../supabase/functions/apple-subscription/apple.ts';
import { products } from '../src/lib/plans.ts';

const P384 = { name: 'ECDSA', namedCurve: 'P-384' }, P256 = { name: 'ECDSA', namedCurve: 'P-256' };
const keys = (alg: EcKeyGenParams) => crypto.subtle.generateKey(alg, true, ['sign', 'verify']);
const oid = (id: string) => new Extension(id, false, new Uint8Array([5, 0]));
const DAY = 86_400_000, now = Date.now();
const cert = (subject: string, issuer: string, publicKey: CryptoKey, signingKey: CryptoKey, extensions: Extension[]) => X509CertificateGenerator.create({ serialNumber: '01', subject: `CN=${subject}`, issuer: `CN=${issuer}`, notBefore: new Date(now - DAY), notAfter: new Date(now + DAY), publicKey, signingKey, signingAlgorithm: { name: 'ECDSA', hash: 'SHA-384' }, extensions });
/** 애플과 같은 모양의 인증서 세 장(루트 → 중간 → 서명용)을 만들어 봐요. */
async function chain(leafOid = '1.2.840.113635.100.6.11.1') {
  const r = await keys(P384), m = await keys(P384), l = await keys(P256);
  const root = await cert('root', 'root', r.publicKey, r.privateKey, []);
  const middle = await cert('middle', 'root', m.publicKey, r.privateKey, [oid('1.2.840.113635.100.6.2.1')]);
  const leaf = await cert('leaf', 'middle', l.publicKey, m.privateKey, [oid(leafOid)]);
  const sha = Buffer.from(await crypto.subtle.digest('SHA-256', root.rawData)).toString('hex');
  const sign = async (payload: object, certs: X509Certificate[] = [leaf, middle, root]) => {
    const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
    const head = `${b({ alg: 'ES256', x5c: certs.map(c => Buffer.from(c.rawData).toString('base64')) })}.${b(payload)}`;
    return `${head}.${Buffer.from(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, l.privateKey, Buffer.from(head))).toString('base64url')}`;
  };
  return { sha, sign, root };
}
const tx: Transaction = { bundleId: 'com.throit.app', productId: 'com.throit.app.premium.monthly', originalTransactionId: '1', expiresDate: now + 30 * DAY, signedDate: now };

test('apple payload: only a genuine, untouched chain with the pinned root is accepted', async () => {
  const a = await chain(), jws = await a.sign(tx);
  assert.deepEqual(await verifyJws(jws, a.sha), tx);
  await assert.rejects(verifyJws(jws), /not signed by Apple/);
  const [h, , s] = jws.split('.');
  await assert.rejects(verifyJws(`${h}.${Buffer.from(JSON.stringify({ ...tx, expiresDate: now * 2 })).toString('base64url')}.${s}`, a.sha), /bad signature/);
  await assert.rejects(verifyJws(await a.sign({ ...tx, signedDate: now + 9 * DAY }), a.sha), /chain/);
  const b = await chain();
  // 진짜 루트를 끼워 넣어도, 그 루트가 서명하지 않은 인증서면 안 돼요.
  const forged = JSON.parse(Buffer.from((await b.sign(tx)).split('.')[0], 'base64url').toString());
  const { X509Certificate } = await import('@peculiar/x509');
  await assert.rejects(verifyJws(await b.sign(tx, [new X509Certificate(forged.x5c[0]), new X509Certificate(forged.x5c[1]), a.root]), a.sha), /chain/);
  const c = await chain('1.2.3');
  await assert.rejects(verifyJws(await c.sign(tx), c.sha), /purpose/);
});

test('apple payload to subscription row: plan, refund, grace period, foreign products; ids match the app', () => {
  assert.equal(toRow(tx)?.plan, 'premium'); assert.equal(toRow(tx)?.active, true);
  assert.equal(toRow({ ...tx, revocationDate: now })?.active, false);
  assert.equal(toRow(tx, { gracePeriodExpiresDate: now + 40 * DAY })?.current_period_end, new Date(now + 40 * DAY).toISOString());
  assert.equal(toRow({ ...tx, bundleId: 'other' }), null); assert.equal(toRow({ ...tx, productId: 'x' }), null); assert.equal(toRow({ ...tx, isUpgraded: true }), null);
  assert.deepEqual(PRODUCTS, Object.fromEntries(Object.entries(products).map(([plan, id]) => [id, plan])));
});

test('late or unrelated news does not end a running subscription', () => {
  const row = toRow(tx)!, saved = { ...row };
  assert.equal(replaces(null, row), true);
  assert.equal(replaces(saved, { ...row, signed_at: new Date(now - 1).toISOString() }), false);
  assert.equal(replaces(saved, { ...row, active: false, signed_at: new Date(now + 1).toISOString() }), true);
  const other = { ...row, original_transaction_id: '2', signed_at: new Date(now + 1).toISOString() };
  assert.equal(replaces(saved, { ...other, active: false }), false);
  assert.equal(replaces(saved, { ...other, current_period_end: new Date(now + 60 * DAY).toISOString() }), true);
  assert.equal(replaces({ ...saved, current_period_end: new Date(now - DAY).toISOString() }, other), true);
});
