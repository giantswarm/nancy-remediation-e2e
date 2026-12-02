# Nancy remediation integration sandbox

Temporary Giant Swarm repository for testing Nancy remediation, signed Herald
pull requests, and GitHub review bypass while required CI remains enforced.
It intentionally starts with a vulnerable Go dependency. It is not a service
to deploy on an installation.

The repository is owned by team-bumblebee. Its creation declaration is
[giantswarm/github#7448](https://github.com/giantswarm/github/pull/7448).
Archive it through the repository lifecycle workflow after the experiment.

See [the test setup and acceptance checks](docs/e2e-testing.md).
