import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { googleIosRedirect, googleIosToken } from '../src/lib/googleAuth.ts';

const ID = '123-abc.apps.googleusercontent.com';
const sha = (s: string, enc: 'hex' | 'base64url') => createHash('sha256').update(s).digest(enc);

test('iOS Google sign-in returns to the reversed client ID and swaps the code for an ID token with PKCE and a hashed nonce', async () => {
  assert.equal(googleIosRedirect(ID), 'com.googleusercontent.apps.123-abc:/oauth2redirect');
  let sent = new URLSearchParams(), form: Record<string, string> = {};
  const r = await googleIosToken(ID, async (url, callback) => { sent = new URL(url).searchParams; return `${callback}?state=${sent.get('state')}&code=c1`; }, async (_url, f) => { form = f; return { id_token: 'tok' }; });
  assert.equal(r.token, 'tok');
  assert.equal(sent.get('nonce'), sha(r.nonce, 'hex'));
  assert.equal(sent.get('code_challenge'), sha(form.code_verifier, 'base64url'));
  assert.equal(form.code, 'c1');
  assert.equal(form.redirect_uri, sent.get('redirect_uri'));
});

test('iOS Google sign-in rejects a mismatched state and treats a refusal as cancelled', async () => {
  const never = async () => { throw new Error('must not be called'); };
  await assert.rejects(googleIosToken(ID, async (_u, cb) => `${cb}?state=other&code=c1`, never), /google sign-in failed/);
  await assert.rejects(googleIosToken(ID, async (_u, cb) => `${cb}?error=access_denied`, never), { code: 'auth/user-cancelled' });
});
