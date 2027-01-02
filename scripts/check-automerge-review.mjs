#!/usr/bin/env node
/**
 * Fail-closed review gate for content auto-merge workflows.
 *
 * Ensures an automated content PR is NEVER enabled for auto-merge unless the
 * exact PR head commit has been reviewed cleanly by either:
 *   1. A trusted human reviewer (OWNER / MEMBER / COLLABORATOR) with APPROVED, or
 *   2. Codex (`chatgpt-codex-connector[bot]`) with `status: "completed"` and
 *      `has_unresolved_findings: false` on the exact head commit SHA.
 *
 * Fails closed on quota exhaustion (`status: "failed"`), unresolved review
 * threads, changes requested, stale head SHAs, or timeout.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODEX_STATE_RE = /<!--\s*codex-review-state:v1\s+(\{[\s\S]*?\})\s*-->/g;
const CODEX_QUOTA_RE = /reached your Codex usage limits/i;
const TRUSTED_HUMAN_ASSOCIATIONS = new Set(['OWNER', 'MEMBER', 'COLLABORATOR']);

const REVIEW_STATE_QUERY = `
query($owner: String!, $repo: String!, $number: Int!) {
  repository(owner: $owner, name: $repo) {
    pullRequest(number: $number) {
      headRefOid
      commits(last: 1) {
        nodes {
          commit {
            oid
            committedDate
          }
        }
      }
      reviews(last: 100) {
        totalCount
        nodes {
          state
          submittedAt
          commit { oid }
          author { __typename login }
          authorAssociation
        }
      }
      comments(last: 100) {
        totalCount
        nodes {
          body
          createdAt
          updatedAt
          author { __typename login }
        }
      }
      reviewThreads(last: 100) {
        totalCount
        nodes {
          isResolved
          isOutdated
        }
      }
      autoMergeRequest {
        enabledAt
      }
    }
  }
}
`;

function normalizeSha(sha) {
  return typeof sha === 'string' ? sha.trim().toLowerCase() : '';
}

function isBotAuthor(author) {
  if (!author || typeof author !== 'object') return false;
  const login = String(author.login ?? '').trim().toLowerCase();
  return (
    author.__typename === 'Bot' ||
    author.type === 'Bot' ||
    author.is_bot === true ||
    login.endsWith('[bot]')
  );
}

export function isCodexBotAuthor(author) {
  if (!isBotAuthor(author)) return false;
  const login = String(author.login ?? '').trim().toLowerCase();
  return login === 'chatgpt-codex-connector' || login === 'chatgpt-codex-connector[bot]';
}

export function isTrustedHumanReviewer(review) {
  const author = review?.author;
  if (!author || typeof author !== 'object' || isBotAuthor(author)) return false;
  if (!String(author.login ?? '').trim()) return false;
  return TRUSTED_HUMAN_ASSOCIATIONS.has(String(review.authorAssociation ?? '').toUpperCase());
}

export function parseCodexStateFromBody(body) {
  if (typeof body !== 'string' || !body.includes('codex-review-state:v1')) return null;
  let lastParsed = null;
  CODEX_STATE_RE.lastIndex = 0;
  let match;
  while ((match = CODEX_STATE_RE.exec(body)) !== null) {
    try {
      const parsed = JSON.parse(match[1]);
      if (parsed && typeof parsed === 'object') {
        lastParsed = parsed;
      }
    } catch {
      // Ignore malformed JSON blocks; fail closed below.
    }
  }
  return lastParsed;
}

/**
 * Pure, fail-closed review gate decision.
 *
 * Returns `{ approved: boolean, pending: boolean, reason: string }`.
 */
export function evaluateAutomergeReviewGate({
  headSha,
  headRefOid,
  headCommittedAt,
  reviews = [],
  comments = [],
  reviewThreads = [],
  truncated = false,
}) {
  const targetSha = normalizeSha(headSha);
  if (!targetSha) {
    return { approved: false, pending: false, reason: 'missing target head SHA' };
  }

  if (truncated) {
    return {
      approved: false,
      pending: false,
      reason: 'PR review/comment history exceeded 100-item page limit; manual review required',
    };
  }

  const currentSha = normalizeSha(headRefOid);
  if (currentSha && currentSha !== targetSha) {
    return {
      approved: false,
      pending: false,
      reason: `PR head changed (${currentSha.slice(0, 7)} != ${targetSha.slice(0, 7)})`,
    };
  }

  const unresolvedCount = (Array.isArray(reviewThreads) ? reviewThreads : []).filter(
    thread => thread && thread.isResolved === false,
  ).length;
  if (unresolvedCount > 0) {
    return {
      approved: false,
      pending: false,
      reason: `${unresolvedCount} unresolved review thread(s) must be resolved first`,
    };
  }

  // Evaluate trusted human reviews (latest decisive decision per reviewer)
  const latestHumanDecision = new Map();
  for (const review of Array.isArray(reviews) ? reviews : []) {
    if (!isTrustedHumanReviewer(review)) continue;
    const state = String(review.state ?? '').toUpperCase();
    if (state !== 'APPROVED' && state !== 'CHANGES_REQUESTED') continue;
    const login = String(review.author.login).toLowerCase();
    const submittedAt = Date.parse(review.submittedAt ?? '') || 0;
    const prev = latestHumanDecision.get(login);
    if (!prev || submittedAt >= prev.submittedAt) {
      latestHumanDecision.set(login, {
        login: review.author.login,
        state,
        commitSha: normalizeSha(review.commit?.oid),
        submittedAt,
      });
    }
  }

  for (const decision of latestHumanDecision.values()) {
    if (decision.state === 'CHANGES_REQUESTED') {
      return {
        approved: false,
        pending: false,
        reason: `changes requested by @${decision.login}`,
      };
    }
  }

  for (const decision of latestHumanDecision.values()) {
    if (decision.state === 'APPROVED' && decision.commitSha === targetSha) {
      return {
        approved: true,
        pending: false,
        reason: `approved by trusted human reviewer @${decision.login}`,
      };
    }
  }

  // Evaluate Codex bot review state for the exact target head SHA
  const codexComments = (Array.isArray(comments) ? comments : [])
    .filter(comment => isCodexBotAuthor(comment?.author))
    .map(comment => ({
      body: String(comment?.body ?? ''),
      ts: Date.parse(comment?.updatedAt ?? comment?.createdAt ?? '') || 0,
    }))
    .sort((a, b) => a.ts - b.ts);

  let latestMatchingState = null;
  let quotaCommentTs = 0;
  for (const entry of codexComments) {
    if (CODEX_QUOTA_RE.test(entry.body)) {
      quotaCommentTs = Math.max(quotaCommentTs, entry.ts);
    }
    const parsed = parseCodexStateFromBody(entry.body);
    const codeReview = parsed?.code_review;
    if (codeReview && normalizeSha(codeReview.commit_sha) === targetSha) {
      latestMatchingState = {
        ts: entry.ts,
        codeReview,
        securityReview: parsed?.security_review ?? null,
      };
    }
  }

  if (latestMatchingState) {
    const { codeReview, securityReview } = latestMatchingState;
    const status = String(codeReview.status ?? '').toLowerCase();
    const secStatus = securityReview?.status ? String(securityReview.status).toLowerCase() : null;

    if (secStatus && secStatus !== 'completed') {
      if (secStatus === 'in_progress' || secStatus === 'pending' || secStatus === 'queued') {
        return {
          approved: false,
          pending: true,
          reason: `Codex security review is ${secStatus}`,
        };
      }
      return {
        approved: false,
        pending: false,
        reason: `Codex security review did not pass (status=${secStatus})`,
      };
    }
    if (securityReview && securityReview.has_unresolved_findings === true) {
      return {
        approved: false,
        pending: false,
        reason: 'Codex security review reported unresolved findings',
      };
    }

    if (status === 'completed') {
      if (codeReview.has_unresolved_findings === false) {
        return {
          approved: true,
          pending: false,
          reason: `Codex review completed cleanly on ${targetSha.slice(0, 7)}`,
        };
      }
      return {
        approved: false,
        pending: false,
        reason: 'Codex review completed with unresolved findings',
      };
    }

    if (status === 'in_progress' || status === 'pending' || status === 'queued') {
      return {
        approved: false,
        pending: true,
        reason: `Codex review is ${status} on ${targetSha.slice(0, 7)}`,
      };
    }

    return {
      approved: false,
      pending: false,
      reason: `Codex review did not complete (status=${status || 'unknown'})`,
    };
  }

  const headCommitTs = Date.parse(headCommittedAt ?? '') || 0;
  if (quotaCommentTs > 0 && (!headCommitTs || quotaCommentTs >= headCommitTs - 60_000)) {
    return {
      approved: false,
      pending: false,
      reason: 'Codex usage limit reached; manual review required',
    };
  }

  return {
    approved: false,
    pending: true,
    reason: `waiting for human approval or Codex review on ${targetSha.slice(0, 7)}`,
  };
}

export function fetchPullRequestReviewState({ repoSlug, prNumber, execFn = execFileSync }) {
  const [owner, repo] = String(repoSlug ?? '').split('/');
  if (!owner || !repo) {
    throw new Error(`Invalid repository slug: ${repoSlug}`);
  }
  const num = Number(prNumber);
  if (!Number.isInteger(num) || num <= 0) {
    throw new Error(`Invalid PR number: ${prNumber}`);
  }
  const raw = execFn(
    'gh',
    [
      'api',
      'graphql',
      '-f',
      `owner=${owner}`,
      '-f',
      `repo=${repo}`,
      '-F',
      `number=${num}`,
      '-f',
      `query=${REVIEW_STATE_QUERY}`,
    ],
    { encoding: 'utf8' },
  );
  const parsed = JSON.parse(raw);
  const pr = parsed?.data?.repository?.pullRequest;
  if (!pr) {
    throw new Error(`Pull request #${num} not found in ${repoSlug}`);
  }
  const latestCommit = pr.commits?.nodes?.[0]?.commit;
  const reviews = pr.reviews?.nodes ?? [];
  const comments = pr.comments?.nodes ?? [];
  const reviewThreads = pr.reviewThreads?.nodes ?? [];
  const truncated =
    (pr.reviews?.totalCount ?? reviews.length) > reviews.length ||
    (pr.comments?.totalCount ?? comments.length) > comments.length ||
    (pr.reviewThreads?.totalCount ?? reviewThreads.length) > reviewThreads.length;
  return {
    headRefOid: pr.headRefOid ?? '',
    headCommittedAt:
      latestCommit && normalizeSha(latestCommit.oid) === normalizeSha(pr.headRefOid)
        ? latestCommit.committedDate ?? ''
        : '',
    reviews,
    comments,
    reviewThreads,
    truncated,
    autoMergeEnabled: Boolean(pr.autoMergeRequest),
  };
}

export async function waitForReviewGate(
  {
    repoSlug,
    prNumber,
    headSha,
    maxWaitSeconds = 420,
    intervalSeconds = 20,
    maxTransientErrors = 2,
  },
  deps = {},
) {
  const fetchFn = deps.fetchFn ?? fetchPullRequestReviewState;
  const sleepFn =
    deps.sleepFn ?? (ms => new Promise(resolveSleep => setTimeout(resolveSleep, ms)));
  const nowFn = deps.nowFn ?? (() => Date.now());
  const safeMaxWait = Number.isFinite(maxWaitSeconds) ? Math.max(0, maxWaitSeconds) : 420;
  const safeInterval = Number.isFinite(intervalSeconds) ? Math.max(1, intervalSeconds) : 20;
  const deadline = nowFn() + safeMaxWait * 1000;

  let attempts = 0;
  let consecutiveErrors = 0;
  let lastDecision = {
    approved: false,
    pending: false,
    reason: 'review gate did not run',
  };

  while (true) {
    attempts += 1;
    let state;
    try {
      state = await fetchFn({ repoSlug, prNumber });
      consecutiveErrors = 0;
    } catch (err) {
      consecutiveErrors += 1;
      const msg = err instanceof Error ? err.message : String(err);
      const remainingMs = deadline - nowFn();
      if (consecutiveErrors > maxTransientErrors || remainingMs <= 0) {
        return {
          approved: false,
          pending: false,
          reason: `GitHub API error after ${consecutiveErrors} attempt(s): ${msg}`,
          attempts,
        };
      }
      await sleepFn(Math.min(safeInterval * 1000, remainingMs));
      continue;
    }
    lastDecision = evaluateAutomergeReviewGate({
      headSha,
      ...state,
    });
    if (lastDecision.approved || !lastDecision.pending) {
      return { ...lastDecision, attempts };
    }
    const remainingMs = deadline - nowFn();
    if (remainingMs <= 0) {
      return {
        approved: false,
        pending: false,
        reason: `timed out after ${safeMaxWait}s (${lastDecision.reason})`,
        attempts,
      };
    }
    await sleepFn(Math.min(safeInterval * 1000, remainingMs));
  }
}

export function parseCliArgs(argv) {
  const opts = {
    repoSlug: process.env.GH_REPO || process.env.GITHUB_REPOSITORY || '',
    prNumber: Number(process.env.PR_NUMBER || 0),
    headSha: process.env.HEAD_SHA || '',
    maxWaitSeconds: 420,
    intervalSeconds: 20,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--repo') opts.repoSlug = argv[++i] ?? '';
    else if (arg === '--pr') opts.prNumber = Number(argv[++i] ?? 0);
    else if (arg === '--head-sha') opts.headSha = argv[++i] ?? '';
    else if (arg === '--max-wait-seconds') opts.maxWaitSeconds = Number(argv[++i] ?? 420);
    else if (arg === '--interval-seconds') opts.intervalSeconds = Number(argv[++i] ?? 20);
    else throw new Error(`Unknown argument: ${arg}`);
  }
  return opts;
}

function isDirectRun() {
  const entry = process.argv[1];
  return Boolean(entry && fileURLToPath(import.meta.url) === resolve(entry));
}

if (isDirectRun()) {
  try {
    const opts = parseCliArgs(process.argv.slice(2));
    const decision = await waitForReviewGate(opts);
    const statusLabel = decision.approved ? 'APPROVED' : 'BLOCKED';
    console.log(
      `Automerge review gate ${statusLabel} after ${decision.attempts} check(s): ${decision.reason}`,
    );
    if (process.env.GITHUB_OUTPUT) {
      const safeReason = String(decision.reason ?? '').replace(/[\r\n]+/g, ' ');
      appendFileSync(
        process.env.GITHUB_OUTPUT,
        `approved=${decision.approved}\nreason=${safeReason}\n`,
      );
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error(`Automerge review gate error (failing closed): ${msg}`);
    if (process.env.GITHUB_OUTPUT) {
      const safeReason = msg.replace(/[\r\n]+/g, ' ');
      appendFileSync(
        process.env.GITHUB_OUTPUT,
        `approved=false\nreason=error: ${safeReason}\n`,
      );
    }
  }
}
