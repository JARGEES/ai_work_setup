---
root: false
targets: ["*"]
description: "GitHub Actions conventions: pinned actions, least privilege, fast and deterministic"
globs: [".github/workflows/*.yml", ".github/workflows/*.yaml"]
---
# GitHub Actions

- Pin third-party actions to a full commit SHA with a version comment; first-party `actions/*` may use major tags.
- Set `permissions:` explicitly at workflow or job level, least privilege (`contents: read` by default).
- Use `concurrency` to cancel superseded runs on PRs. Cache dependencies with a lockfile-based key.
- Secrets only via `${{ secrets.* }}`; never echo them; prefer OIDC over long-lived cloud keys.
- Jobs are deterministic: pinned tool versions, no `latest`, no network downloads without checksums.
- Deploy jobs require an environment with protection rules and never run on PR events from forks.
- Verify locally what you can (lint the YAML, run the same commands). A workflow change is not verified until a run is green.
