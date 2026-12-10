## Deploy

After pushing a new `paulwoods/room-layout:<version>` image:

1. `ssh ocean`, then `cd ~/caddy`.
2. In `docker-compose.yml`, set the `room-layout` service's image tag to the new version.
3. Run `./t.sh`: it recreates `room-layout`, pulling the new tag.

Done when `https://rooms.mrpaulwoods.com/` serves the new build (its `/assets/index-*.js` hash changes).

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `paulwoods/room-layout`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
