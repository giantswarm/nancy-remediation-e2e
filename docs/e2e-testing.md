# Test setup

This sandbox exercises the unmerged changes in
[architect-orb#1088](https://github.com/giantswarm/architect-orb/pull/1088),
[github-workflows#398](https://github.com/giantswarm/github-workflows/pull/398),
[devctl#3822](https://github.com/giantswarm/devctl/pull/3822), and
[github#7447](https://github.com/giantswarm/github/pull/7447).
The implementation PRs remain unmerged.

The CircleCI override pins the development orb to commit
`c8a9db086e9f6ed74c55817995c77dfc5902d987`. The controller, publisher and merge
guard are copied from github-workflows commit
`05082263d8291124edf458a1dc2eb3a6d97dea6a`.

The test uses the same Go/app CI generator with branch publishing as
klaus-gateway. Its nine required checks, expected GitHub Actions source App,
strict-check setting, settings and baseline bypass actors are copied from
that repository. The Go program and chart are minimal fixtures, so this tests
the CI and repository policy rather than gateway application behavior.

The review rule requires one approval and CODEOWNERS approval from
team-bumblebee. This is stricter than klaus-gateway's current review rule,
which requires one approval but does not enable CODEOWNERS approval.
The two rulesets stay separate. Herald (App id 414149, heraldbot) may bypass
the review ruleset in pull-request mode only. It must never appear in the
required-check ruleset's bypass actors.

## Harness differences

- The reusable workflows and their helper checkouts resolve to this sandbox's
  default branch, so unmerged implementation code can receive real status events.
- The test variable `NANCY_E2E_MERGE_ENABLED` gates only the merge job while the
  experiment establishes its negative controls. Detection and fixation use
  the actual controller and fixer. Set the variable to `true` to run the merge guard.
- The manual rules probe attempts a merge as Herald and requires GitHub to
  reject it for the selected gate. It cannot run outside this sandbox.
- Temporary policy and CI overrides are experimental configuration. The
  declaration PR records repository ownership; the new Nancy opt-in is not yet
  available in the deployed repository schema. Compare live rule snapshots
  immediately before each merge probe.

## Acceptance checks

1. A real CircleCI Nancy failure on main emits `NANCY_FINDINGS_CONFIRMED` and
   triggers the fixer without a schedule or manual fixer dispatch.
2. The fixer publishes exactly one signed Herald commit and a remediation PR
   targeting main. Repeated events preserve that PR and its checked head.
3. Before granting Herald review bypass, green CI with zero approvals still
   leaves the remediation PR blocked by GitHub.
4. With review bypass granted, a separate PR failing required CI still cannot
   be merged as Herald. The same required-check ruleset remains active.
5. The valid remediation PR merges as Herald with zero approvals only after
   its required CI succeeds. CODEOWNERS remains configured and enforced.
6. Out-of-scope changes, incomplete diffs and unbounded ignores remain rejected
   by the merge guard. The copied controller tests exercise these cases.

Archive the repository after recording the evidence. Do not copy its
intentionally vulnerable fixture or its test-only rules probe into production.

## Repeated experiment

Renovate independently merged its own dependency repair into the original main
branch during the GitHub outage. The repeated experiment uses `nancy-e2e` as
the default branch, seeded from the original vulnerable bootstrap. Renovate
is disabled in this disposable baseline so it cannot change the dependency
under test. Original branches and pull requests retain the first experiment.

The active rulesets follow the default branch and retain their required
checks, source bindings and review requirements. Sandbox-only workflow
checkout refs, the manual probe and the schema-check branch filter point to
`nancy-e2e`. Production controller, publisher and merge-guard scripts remain
unchanged. All nine required checks still run on remediation pull requests.

## Unattended schedule trial

This baseline uses `nancy-unattended-schedule` as the disposable repository default branch.
Herald review-only bypass and automatic merging are enabled before the initial
Nancy failure. After setup, the experiment only reads results: no manual fixer
or controller dispatch, no approvals and no ruleset changes. The accepted merge
run must have event `schedule`. The nine required checks remain unchanged.

The existing required pre-commit job runs every normal hook, then a test-only
read-only step waits for all six required CircleCI statuses and every active
status-triggered controller run to finish, followed by 60 seconds without
changes. This keeps the real required check pending while status handlers
observe it, so the subsequent successful check must be picked up by the
scheduled controller. No check result is synthesized or bypassed.
