import test from 'node:test';
import assert from 'node:assert/strict';
import { alertMail, recipients, runAlert } from '../supabase/functions/report-alert/alert.ts';

const due = [{ id: 'a', kind: 'post', reason: 'spam' }, { id: 'b', kind: 'post', reason: 'spam' }, { id: 'c', kind: 'comment', reason: 'harassment' }];
test('report alert: the mail counts reports by kind and reason', () => {
  const m = alertMail(due, 'https://example.com/reports');
  assert.equal(m.subject, '[throit] 새 신고 3건');
  assert.match(m.text, /필렛 · 스팸: 2건/); assert.match(m.text, /댓글 · 괴롭힘·혐오: 1건/); assert.match(m.text, /https:\/\/example.com\/reports/);
});
test('report alert: nothing to tell sends nothing; a failed mail is not marked as sent', async () => {
  const log: string[] = []; const base = { dashboard: '', finish: async (ids: string[]) => { log.push('finish ' + ids.join()); }, send: async () => { log.push('send'); } };
  assert.equal(await runAlert({ ...base, claim: async () => [] }), 0); assert.deepEqual(log, []);
  await assert.rejects(runAlert({ ...base, claim: async () => due, send: async () => { throw new Error('resend 500'); } })); assert.deepEqual(log, []);
  assert.equal(await runAlert({ ...base, claim: async () => due }), 3); assert.deepEqual(log, ['send', 'finish a,b,c']);
});
test('report alert: one or more recipients, support address by default', () => {
  assert.deepEqual(recipients(undefined), ['support@throit.com']); assert.deepEqual(recipients(' , '), ['support@throit.com']);
  assert.deepEqual(recipients('a@example.com, b@example.com'), ['a@example.com', 'b@example.com']);
});
