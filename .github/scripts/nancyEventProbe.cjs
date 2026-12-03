const fs = require('node:fs');
const { merge } = require('./mergeNancy.cjs');
const { clients } = require('./nancyRemediation.cjs');
const event = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH));
const intercepted = new Error('Merge intercepted before HTTP');
const planned = [];
(async () => {
  let result;
  try {
    result = await merge(process.env.GITHUB_REPOSITORY, {
      ...clients({ githubToken: process.env.GH_TOKEN, circleToken: process.env.CIRCLECI_TOKEN }),
      bot: 'heraldbot[bot]', trigger: { name: process.env.GITHUB_EVENT_NAME, event },
      mergeGithub: async (path, options) => { planned.push({ path, ...options }); throw intercepted; },
    });
  } catch (error) { if (error !== intercepted) throw error; result = 'ELIGIBLE_NO_MERGE'; }
  const evidence = { result, event: process.env.GITHUB_EVENT_NAME, observed_at: new Date().toISOString(),
    workflow: event.workflow_run && { id: event.workflow_run.id, name: event.workflow_run.name,
      path: event.workflow_run.path, branch: event.workflow_run.head_branch, sha: event.workflow_run.head_sha,
      conclusion: event.workflow_run.conclusion, attempt: event.workflow_run.run_attempt },
    status: event.context && { context: event.context, sha: event.sha, state: event.state },
    planned_merges: planned, merge_http_requests_sent: 0 };
  console.log('NANCY_EVENT_EVIDENCE ' + JSON.stringify(evidence));
  fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, JSON.stringify(evidence, null, 2));
})().catch(error => { console.error(error.message); process.exitCode = 1; });
