const assert = require('node:assert/strict');
const fs = require('node:fs');

const repository = process.env.GITHUB_REPOSITORY;
const sha = process.env.NANCY_TEST_HEAD;
const quietMs = 60 * 1000;
const timeoutMs = 15 * 60 * 1000;

async function get(path) {
  const response = await fetch(`https://api.github.com${path}`, {
    redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${process.env.GH_TOKEN}`,
      'X-GitHub-Api-Version': '2022-11-28' },
  });
  if (!response.ok) throw new Error(`GitHub read failed with HTTP ${response.status}`);
  return response.json();
}

async function statusRuns(root) {
  const runs = [];
  for (let page = 1; page <= 10; page++) {
    const data = await get(`${root}/actions/workflows/zz_generated.nancy_remediation.yaml/runs?event=status&per_page=100&page=${page}`);
    runs.push(...data.workflow_runs);
    if (data.workflow_runs.length < 100) return runs;
  }
  throw new Error('Status-run pagination limit reached; timing proof would be incomplete');
}

async function main() {
  assert.equal(repository, 'giantswarm/nancy-remediation-e2e');
  assert.equal(process.env.NANCY_TEST_BASE, 'nancy-unattended-schedule');
  assert.match(sha || '', /^[0-9a-f]{40}$/);
  assert.ok(process.env.GH_TOKEN);
  const root = `/repos/${repository}`;
  const required = JSON.parse(fs.readFileSync('test-config/required-checks.json', 'utf8'))
    .required_status_checks.map(check => check.context).filter(name => name.startsWith('ci/circleci: '));
  assert.equal(required.length, 6);
  const started = Date.now();
  let signature;
  let quietSince;
  let previousState;
  while (Date.now() - started < timeoutMs) {
    const [combined, runs] = await Promise.all([get(`${root}/commits/${sha}/status`), statusRuns(root)]);
    const statuses = new Map(combined.statuses.map(status => [status.context, status]));
    const failed = required.filter(name => ['failure', 'error'].includes(statuses.get(name)?.state));
    if (failed.length) throw new Error(`Required CircleCI failure: ${failed.join(', ')}`);
    const complete = required.filter(name => statuses.get(name)?.state === 'success');
    const active = runs.filter(run => run.status !== 'completed');
    const state = `${complete.length}/${required.length} required CircleCI checks succeeded; ${active.length} status-controller runs active`;
    if (state !== previousState) { console.log(state); previousState = state; }
    if (complete.length === required.length && !active.length) {
      const current = JSON.stringify({
        statuses: combined.statuses.map(status => [status.context, status.state, status.created_at]),
        runs: runs.map(run => [run.id, run.status, run.updated_at]),
      });
      if (current !== signature) {
        signature = current;
        quietSince = Date.now();
        console.log('All status-controller runs drained; starting the 60-second quiet interval');
      }
      if (Date.now() - quietSince >= quietMs) {
        const proof = { repository, sha, required_circleci_checks: required,
          last_circleci_status_at: required.map(name => statuses.get(name).created_at).sort().at(-1),
          last_status_controller_at: runs.map(run => run.updated_at).sort().at(-1),
          quiet_seconds: Math.floor((Date.now() - quietSince) / 1000),
          released_at: new Date().toISOString(), active_status_runs: 0 };
        console.log(JSON.stringify(proof, null, 2));
        fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\nUnattended fallback timing proof:\n\n\`\`\`json\n${JSON.stringify(proof, null, 2)}\n\`\`\`\n`);
        return;
      }
    } else {
      signature = undefined;
      quietSince = undefined;
    }
    await new Promise(resolve => setTimeout(resolve, 10000));
  }
  throw new Error('Timed out waiting for the required CircleCI checks and status controllers');
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
