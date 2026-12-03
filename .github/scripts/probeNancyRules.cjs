const assert = require('node:assert/strict');
const fs = require('node:fs');
const { clients, allPages } = require('./nancyRemediation.cjs');
const { checksGreen } = require('./mergeNancy.cjs');

async function main() {
  const repository = process.env.GITHUB_REPOSITORY;
  assert.equal(repository, 'giantswarm/nancy-remediation-e2e');
  assert.equal(process.env.GITHUB_REF, 'refs/heads/nancy-unattended-schedule');
  assert.equal(process.env.REMEDIATION_BOT, 'heraldbot[bot]');
  assert.ok(process.env.NANCY_TOKEN, 'Nancy organization secret must be available');
  const gate = process.env.EXPECTED_GATE;
  assert.ok(['credentials', 'reviews', 'checks'].includes(gate));
  const root = `/repos/${repository}`;
  const { github } = clients({ githubToken: process.env.GH_TOKEN });
  const app = clients({ githubToken: process.env.MERGE_TOKEN });
  assert.equal((await app.github(root)).full_name, repository);
  if (gate === 'credentials') {
    console.log('Herald token and Nancy secret are available to the sandbox');
    return;
  }
  assert.match(process.env.PROBE_PR || '', /^[1-9]\d*$/);
  const number = Number(process.env.PROBE_PR);
  const pr = await github(`${root}/pulls/${number}`);
  assert.equal(pr.state, 'open');
  assert.equal(pr.draft, false);
  assert.equal(pr.base.ref, 'nancy-unattended-schedule');
  const sha = pr.head.sha;
  const reviews = await allPages(github, `${root}/pulls/${number}/reviews`);
  assert.equal(reviews.filter(review => review.state === 'APPROVED').length, 0);
  const statuses = await allPages(github, `${root}/commits/${sha}/statuses`);
  const checks = await allPages(github, `${root}/commits/${sha}/check-runs?filter=latest`, 'check_runs');
  if (gate === 'reviews') {
    assert.ok(checksGreen(checks, statuses), 'Review probe requires green CI');
    const required = JSON.parse(fs.readFileSync('test-config/required-checks.json', 'utf8'));
    for (const check of required.required_status_checks) {
      assert.ok(check.integration_id
        ? checks.some(run => run.name === check.context && run.app.id === check.integration_id && run.conclusion === 'success')
        : statuses.find(status => status.context === check.context)?.state === 'success',
      `Missing required success: ${check.context}`);
    }
  } else {
    assert.equal(statuses.find(status => status.context === 'ci/circleci: go-build')?.state, 'failure');
  }
  const response = await fetch(`https://api.github.com${root}/pulls/${number}/merge`, {
    method: 'PUT', redirect: 'error', signal: AbortSignal.timeout(30000),
    headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${process.env.MERGE_TOKEN}`,
      'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28' },
    body: JSON.stringify({ merge_method: 'squash', sha }),
  });
  const body = await response.json();
  assert.equal(body.merged === true, false, 'GitHub unexpectedly allowed the forbidden sandbox merge');
  assert.equal(response.status, 405, `Expected a policy rejection, got HTTP ${response.status}: ${body.message}`);
  assert.match(body.message, gate === 'reviews' ? /review|approv|code.?owner/i : /status|check|pending|failing/i);
  assert.equal((await github(`${root}/pulls/${number}`)).merged, false);
  const evidence = { repository, number, sha, actor: process.env.REMEDIATION_BOT,
    expected_gate: gate, http_status: response.status, message: body.message, approving_reviews: 0, merged: false };
  const text = JSON.stringify(evidence, null, 2);
  console.log(text);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\n\`\`\`json\n${text}\n\`\`\`\n`);
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
