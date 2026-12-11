# ReadMeABook Custom

A custom Docker build of [ReadMeABook](https://github.com/kikootwo/ReadMeABook) with configurable requester tags for Audiobookshelf. All other application functionality comes from upstream.

## Docker image

```yaml
image: ghcr.io/johnhaxx/readmeabook-custom:stable-1
```

Use the image in an existing ReadMeABook Compose configuration. Refer to the [upstream documentation](https://github.com/kikootwo/ReadMeABook) for installation and general configuration.

The image is built for `linux/amd64`. Version-specific tags and corresponding source archives are available under [Releases](https://github.com/johnhaxx/readmeabook-custom/releases).

## Requester tags

Enable requester tagging in ReadMeABook's Audiobookshelf settings, then configure the following environment variables as needed.

| Variable | Default | Description |
| --- | --- | --- |
| `RMAB_REQUESTER_TAG_LENGTH` | `0` | Maximum length of the normalized username, excluding the `req:` prefix. Accepts 1–64; 0 retains the full username. |
| `RMAB_REQUESTER_TAG_ALIASES` | `{}` | JSON object mapping permanent RMAB user IDs to custom tag suffixes. |

Example Compose configuration:

```yaml
environment:
  RMAB_REQUESTER_TAG_LENGTH: "4"
  RMAB_REQUESTER_TAG_ALIASES: '{"example-user-id":"haxx"}'
```

With this configuration, `John Smith` becomes `req:john`. The account assigned the alias `haxx` receives `req:haxx`, regardless of its username.

Aliases take precedence over the length limit and must contain 1–64 lowercase ASCII letters, digits, hyphens or underscores, beginning with a letter or digit.

Upstream eligibility rules and collision handling are preserved. Invalid configuration prevents tagging. Existing tags are not removed automatically; review tag collisions and Audiobookshelf access permissions before changing the configuration.

## Builds

[GitHub Actions](https://github.com/johnhaxx/readmeabook-custom/actions/workflows/rebuild.yml) checks for stable upstream v1 releases twice daily. Each new build applies the local patch, runs the test suite, builds with the upstream unified Dockerfile and verifies container startup in isolation.

The `stable-1` tag advances only after a successful build and validation. Incompatible upstream changes require manual review.

## Development

```bash
bash scripts/prepare.sh v1.4.0 /tmp/rmab-custom-source
cd /tmp/rmab-custom-source
npm ci
npx prisma generate
npm test
```

Requires Node.js 24, npm, Git and Python 3. The upstream test suite also requires FFmpeg.

## License

[AGPL-3.0](LICENSE), consistent with ReadMeABook. Credit for the application belongs to the upstream project and its contributors.
