## Deploy

To release, raise the `version` in `package.json` and push `develop`. `.github/workflows/release.yml` runs when that version is not yet on Docker Hub. It runs the tests, builds and pushes `paulwoods/room-layout:<version>`, then deploys it.

The deploy goes over SSH to ocean, using a key that can only run `~/caddy/deploy-room-layout.sh`, a copy of `deploy-room-layout.sh` in this repo. That script:

- sets the image tag in `docker-compose.yml`;
- runs `./t.sh`;
- commits the tag change in `~/caddy`;
- checks that `/api/houses` answers.

It doesn't roll back. If a deploy fails, push a fixed version.

If you change `deploy-room-layout.sh`, copy it to `~/caddy` on ocean by hand.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `paulwoods/room-layout`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
