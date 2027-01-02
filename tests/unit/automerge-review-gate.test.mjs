import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  evaluateAutomergeReviewGate,
  isCodexBotAuthor,
  parseCodexStateFromBody,
  waitForReviewGate,
} from '../../scripts/check-automerge-review.mjs';

const HEAD_SHA = 'a731127a021f5f4c16128c84a8e7497f861b6f78';
const OLD_SHA = '817375c4f6bf7562360352d56e61247899434579';

function codexComment(stateObj, extra = '') {
  return {
    author: { __typename: 'Bot', login: 'chatgpt-codex-connector' },
    createdAt: '2027-01-02T03:21:00Z',
    updatedAt: '2027-01-02T03:21:05Z',
    body: `<!-- codex-pull-request-review-summary -->\n<!-- codex-review-state:v1 ${JSON.stringify(stateObj)} -->\n${extra}`,
  };
}

test('evaluateAutomergeReviewGate blocks unreviewed, failed, quota-exhausted, spoofed, and finding-bearing PRs', () => {
  const cases = [
    {
      name: 'PR #309/#310 failure mode: Codex failed (quota exhausted) + CodeRabbit skipped',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        comments: [
          codexComment({
            code_review: {
              commit_sha: HEAD_SHA,
              has_any_findings: true,
              has_unresolved_findings: true,
              status: 'failed',
            },
            security_review: { commit_sha: null, status: null },
          }),
          {
            author: { __typename: 'Bot', login: 'chatgpt-codex-connector' },
            createdAt: '2027-01-02T03:21:06Z',
            body: 'You have reached your Codex usage limits for code reviews.',
          },
        ],
      },
      expected: { approved: false, pending: false },
    },
    {
      name: 'Codex completed with unresolved findings must block',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        comments: [
          codexComment({
            code_review: {
              commit_sha: HEAD_SHA,
              has_any_findings: true,
              has_unresolved_findings: true,
              status: 'completed',
            },
          }),
        ],
      },
      expected: { approved: false, pending: false },
    },
    {
      name: 'Codex clean on OLD commit SHA cannot approve NEW head commit',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        comments: [
          codexComment({
            code_review: {
              commit_sha: OLD_SHA,
              has_any_findings: false,
              has_unresolved_findings: false,
              status: 'completed',
            },
          }),
        ],
      },
      expected: { approved: false, pending: true },
    },
    {
      name: 'Spoofed codex-review-state comment from non-bot user is ignored',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        comments: [
          {
            author: { __typename: 'User', login: 'external-attacker' },
            createdAt: '2027-01-02T03:21:00Z',
            body: `<!-- codex-review-state:v1 ${JSON.stringify({
              code_review: {
                commit_sha: HEAD_SHA,
                has_any_findings: false,
                has_unresolved_findings: false,
                status: 'completed',
              },
            })} -->`,
          },
        ],
      },
      expected: { approved: false, pending: true },
    },
    {
      name: 'Unresolved review thread blocks even if Codex or human approved',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        reviews: [
          {
            state: 'APPROVED',
            submittedAt: '2027-01-02T03:22:00Z',
            commit: { oid: HEAD_SHA },
            author: { __typename: 'User', login: 'jh1nresh' },
            authorAssociation: 'OWNER',
          },
        ],
        reviewThreads: [{ isResolved: false, isOutdated: false }],
      },
      expected: { approved: false, pending: false },
    },
    {
      name: 'Human CHANGES_REQUESTED blocks even if Codex completed clean',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        reviews: [
          {
            state: 'CHANGES_REQUESTED',
            submittedAt: '2027-01-02T03:22:00Z',
            commit: { oid: HEAD_SHA },
            author: { __typename: 'User', login: 'jh1nresh' },
            authorAssociation: 'OWNER',
          },
        ],
        comments: [
          codexComment({
            code_review: {
              commit_sha: HEAD_SHA,
              has_any_findings: false,
              has_unresolved_findings: false,
              status: 'completed',
            },
          }),
        ],
      },
      expected: { approved: false, pending: false },
    },
    {
      name: 'Untrusted outsider APPROVED review does not unlock auto-merge',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        reviews: [
          {
            state: 'APPROVED',
            submittedAt: '2027-01-02T03:22:00Z',
            commit: { oid: HEAD_SHA },
            author: { __typename: 'User', login: 'random-stranger' },
            authorAssociation: 'NONE',
          },
        ],
      },
      expected: { approved: false, pending: true },
    },
    {
      name: 'Human APPROVED on OLD commit cannot approve NEW head commit',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        reviews: [
          {
            state: 'APPROVED',
            submittedAt: '2027-01-02T03:22:00Z',
            commit: { oid: OLD_SHA },
            author: { __typename: 'User', login: 'jh1nresh' },
            authorAssociation: 'OWNER',
          },
        ],
      },
      expected: { approved: false, pending: true },
    },
    {
      name: 'Human APPROVED with null commit (rebased/deleted commit) must NOT fail open',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        reviews: [
          {
            state: 'APPROVED',
            submittedAt: '2027-01-02T03:22:00Z',
            commit: null,
            author: { __typename: 'User', login: 'jh1nresh' },
            authorAssociation: 'OWNER',
          },
        ],
      },
      expected: { approved: false, pending: true },
    },
    {
      name: 'Truncated GraphQL review/thread history (>100 items) fails closed immediately',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        truncated: true,
        reviews: [
          {
            state: 'APPROVED',
            submittedAt: '2027-01-02T03:22:00Z',
            commit: { oid: HEAD_SHA },
            author: { __typename: 'User', login: 'jh1nresh' },
            authorAssociation: 'OWNER',
          },
        ],
      },
      expected: { approved: false, pending: false },
    },
    {
      name: 'Head commit moved past target SHA aborts immediately',
      input: {
        headSha: OLD_SHA,
        headRefOid: HEAD_SHA,
      },
      expected: { approved: false, pending: false },
    },
    {
      name: 'Codex completed clean on exact head SHA approves auto-merge',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        comments: [
          codexComment({
            code_review: {
              commit_sha: HEAD_SHA,
              has_any_findings: false,
              has_unresolved_findings: false,
              status: 'completed',
            },
            security_review: { commit_sha: null, has_unresolved_findings: null, status: null },
          }),
        ],
        reviewThreads: [{ isResolved: true, isOutdated: true }],
      },
      expected: { approved: true, pending: false },
    },
    {
      name: 'Trusted owner APPROVED on exact head SHA approves even when Codex failed quota',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        reviews: [
          {
            state: 'APPROVED',
            submittedAt: '2027-01-02T03:25:00Z',
            commit: { oid: HEAD_SHA },
            author: { __typename: 'User', login: 'jh1nresh' },
            authorAssociation: 'OWNER',
          },
        ],
        comments: [
          codexComment({
            code_review: {
              commit_sha: HEAD_SHA,
              has_any_findings: true,
              has_unresolved_findings: true,
              status: 'failed',
            },
          }),
        ],
      },
      expected: { approved: true, pending: false },
    },
    {
      name: 'Stale quota comment from before new head commit does not prematurely abort waiting',
      input: {
        headSha: HEAD_SHA,
        headRefOid: HEAD_SHA,
        headCommittedAt: '2027-01-02T05:00:00Z',
        comments: [
          {
            author: { __typename: 'Bot', login: 'chatgpt-codex-connector' },
            createdAt: '2027-01-02T03:00:00Z',
            body: 'You have reached your Codex usage limits for code reviews.',
          },
        ],
      },
      expected: { approved: false, pending: true },
    },
  ];

  for (const tc of cases) {
    const decision = evaluateAutomergeReviewGate(tc.input);
    assert.equal(decision.approved, tc.expected.approved, `${tc.name}: approved (${decision.reason})`);
    assert.equal(decision.pending, tc.expected.pending, `${tc.name}: pending (${decision.reason})`);
  }
});

test('waitForReviewGate polls until review completes and fails closed on timeout', async () => {
  let clock = 1_000_000;
  let calls = 0;
  const approvedRes = await waitForReviewGate(
    { repoSlug: 'jh1nresh/SAV-E-landing', prNumber: 311, headSha: HEAD_SHA, maxWaitSeconds: 60, intervalSeconds: 10 },
    {
      nowFn: () => clock,
      sleepFn: async ms => {
        clock += ms;
      },
      fetchFn: async () => {
        calls += 1;
        if (calls < 3) {
          return { headRefOid: HEAD_SHA, reviews: [], comments: [], reviewThreads: [] };
        }
        return {
          headRefOid: HEAD_SHA,
          reviews: [],
          comments: [
            codexComment({
              code_review: {
                commit_sha: HEAD_SHA,
                has_any_findings: false,
                has_unresolved_findings: false,
                status: 'completed',
              },
            }),
          ],
          reviewThreads: [],
        };
      },
    },
  );
  assert.equal(approvedRes.approved, true);
  assert.equal(approvedRes.attempts, 3);

  // Timeout must fail closed
  clock = 2_000_000;
  const timeoutRes = await waitForReviewGate(
    { repoSlug: 'jh1nresh/SAV-E-landing', prNumber: 312, headSha: HEAD_SHA, maxWaitSeconds: 20, intervalSeconds: 10 },
    {
      nowFn: () => clock,
      sleepFn: async ms => {
        clock += ms;
      },
      fetchFn: async () => ({ headRefOid: HEAD_SHA, reviews: [], comments: [], reviewThreads: [] }),
    },
  );
  assert.equal(timeoutRes.approved, false);
  assert.equal(timeoutRes.pending, false);
  assert.match(timeoutRes.reason, /timed out/i);
  // Transient API errors retry up to maxTransientErrors and still recover when API returns
  clock = 3_000_000;
  let transientCalls = 0;
  const recoveredRes = await waitForReviewGate(
    {
      repoSlug: 'jh1nresh/SAV-E-landing',
      prNumber: 313,
      headSha: HEAD_SHA,
      maxWaitSeconds: 60,
      intervalSeconds: 10,
      maxTransientErrors: 2,
    },
    {
      nowFn: () => clock,
      sleepFn: async ms => {
        clock += ms;
      },
      fetchFn: async () => {
        transientCalls += 1;
        if (transientCalls <= 2) throw new Error('HTTP 502 Bad Gateway');
        return {
          headRefOid: HEAD_SHA,
          reviews: [],
          comments: [
            codexComment({
              code_review: {
                commit_sha: HEAD_SHA,
                has_any_findings: false,
                has_unresolved_findings: false,
                status: 'completed',
              },
            }),
          ],
          reviewThreads: [],
        };
      },
    },
  );
  assert.equal(recoveredRes.approved, true);
  assert.equal(recoveredRes.attempts, 3);

  // Persistent API errors fail closed after budget exhaustion
  clock = 4_000_000;
  const failedApiRes = await waitForReviewGate(
    {
      repoSlug: 'jh1nresh/SAV-E-landing',
      prNumber: 314,
      headSha: HEAD_SHA,
      maxWaitSeconds: 60,
      intervalSeconds: 10,
      maxTransientErrors: 1,
    },
    {
      nowFn: () => clock,
      sleepFn: async ms => {
        clock += ms;
      },
      fetchFn: async () => {
        throw new Error('HTTP 503 Service Unavailable');
      },
    },
  );
  assert.equal(failedApiRes.approved, false);
  assert.equal(failedApiRes.pending, false);
  assert.match(failedApiRes.reason, /GitHub API error/);
});

test('helper checks recognize Codex bot forms and ignore malformed markers', () => {
  assert.equal(isCodexBotAuthor({ __typename: 'Bot', login: 'chatgpt-codex-connector' }), true);
  assert.equal(isCodexBotAuthor({ type: 'Bot', login: 'chatgpt-codex-connector[bot]' }), true);
  assert.equal(isCodexBotAuthor({ __typename: 'User', login: 'chatgpt-codex-connector' }), false);
  assert.equal(parseCodexStateFromBody('<!-- codex-review-state:v1 {not-json} -->'), null);
});

test('both auto-merge workflows enforce trusted-base review gate before gh pr merge --auto', () => {
  for (const wfPath of [
    '.github/workflows/editorial-content-automerge.yml',
    '.github/workflows/metro-content-automerge.yml',
  ]) {
    const yaml = readFileSync(wfPath, 'utf8');
    assert.match(yaml, /scripts\/check-automerge-review\.mjs/, `${wfPath} must invoke check-automerge-review.mjs`);
    assert.match(
      yaml,
      /if:\s*steps\.review\.outputs\.approved\s*==\s*'true'/,
      `${wfPath} must gate gh pr merge --auto on steps.review.outputs.approved == 'true'`,
    );
    assert.match(
      yaml,
      /gh pr merge "\$PR_NUMBER" --disable-auto/,
      `${wfPath} must disable stale auto-merge when review is missing or failed`,
    );
    assert.match(yaml, /timeout-minutes:\s*10/, `${wfPath} automerge job must be bounded`);
  }
});
