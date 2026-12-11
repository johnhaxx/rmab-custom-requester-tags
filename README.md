# ReadMeABook custom build

Small, source-based modifications to [ReadMeABook](https://github.com/kikootwo/ReadMeABook), not an independent application. Upstream's AGPL-3.0 license applies to the modified program. No deployment configuration, account data or secrets are included.

## Requester tags

Set the runtime environment variable `RMAB_REQUESTER_TAG_LENGTH=4` to use the first four normalized username characters (for example, `req:john`). Unset or `0` preserves upstream behavior. Integers 1–64 are supported; invalid values refuse tagging. The upstream eligibility, duplicate-tag refusal, repair, access request and backfill mechanisms are retained. Existing ABS tags are never removed by this patch. Review tag collisions, deleted-user overlaps and ABS permissions before enabling it on an existing library.

## Release pipeline

GitHub Actions checks stable upstream v1 tags twice daily and on manual dispatch. It checks out the exact upstream commit, applies a narrowly scoped patch that fails on source drift, runs upstream and custom tests, builds using upstream's unified Dockerfile for linux/amd64, starts a disposable container without network or production data, and checks its HTTP health endpoint. Only a successful build can be published. Tags contain the upstream version and build identity; `stable-1` points to the last successful build. Major-version changes require review. No direct access to a production server is granted to CI. The corresponding patched source and build scripts are attached to the release.

The production deployment is intentionally separate: verify the custom image, test a sanitized/isolated data copy, check tag collisions and permissions, then use the host's controlled updater. A failed build leaves the last successful image unchanged. GitHub Actions failure notifications depend on the repository owner's notification settings.

## Local preparation

```bash
bash scripts/prepare.sh v1.4.0 /tmp/rmab-custom-source
cd /tmp/rmab-custom-source
npm ci
npx prisma generate
npm test
```

The custom patch and build scripts are distributed under AGPL-3.0, consistent with upstream. See the included LICENSE and the exact upstream source in each successful build's release.

### Per-user aliases

Set `RMAB_REQUESTER_TAG_ALIASES` to a JSON object keyed by permanent RMAB user IDs, with lowercase alphanumeric tag suffixes (hyphens and underscores allowed after the first character). Example: `{"example-user-id":"haxx"}`. Aliases override the length limit, remain stable after username changes, and participate in upstream collision checks and eligibility. Invalid configuration refuses tagging. Keep real account IDs in local deployment configuration, not this public repository.
