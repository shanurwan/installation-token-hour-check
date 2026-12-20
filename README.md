# installation-token-hour-check

Does [github-as-code](https://github.com/ipdxco/github-as-code)'s GitHub client keep working after a GitHub App installation token's one-hour lifetime?

The workflow runs two jobs side by side on GitHub-hosted runners, each calling the API once a minute for 75 minutes through github-as-code's own `GitHub.getGitHub()` client at `eaa899d`:

- `master`: the client as it is, which fetches one installation token up front.
- `piotr-fix`: the same code with the change from [filecoin-project/github-mgmt@c887c91](https://github.com/filecoin-project/github-mgmt/commit/c887c91844b93fa2f77e6efccd03a80845440f35) (`authStrategy: createAppAuth`), which lets Octokit renew the token.

Each log line shows the minute, the HTTP status, and the first 8 hex characters of the token's SHA-256, so a renewed token is visible without printing it. A job fails if any call fails.

Files: [probe.ts](probe.ts), [piotr-github-ts.patch](piotr-github-ts.patch), [the workflow](.github/workflows/check.yml).
