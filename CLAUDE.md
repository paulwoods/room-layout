## Deploy

After pushing a new `paulwoods/room-layout:<version>` image:

1. `ssh ocean`, then `cd ~/caddy`.
2. In `docker-compose.yml`, set the `room-layout` service's image tag to the new version.
3. Run `./t.sh`: it recreates `room-layout`, pulling the new tag.

Done when `https://rooms.mrpaulwoods.com/` serves the new build (its `/assets/index-*.js` hash changes).

Since the move to Postgres (ADR-0002), the `room-layout` service needs, once, in `~/caddy`:

- a `roomlayout` database and user in the shared `postgres` container, created as `init-app-db.sh` does for the other apps;
- `room-layout.env` with `PGHOST=postgres`, `PGUSER`, `PGPASSWORD` and `PGDATABASE=roomlayout`, named in the service's `env_file`;
- in the `Caddyfile`, `reverse_proxy room-layout:8080` (the image listens on 8080, not 80) and a `basic_auth` block like kitchen's, its bcrypt hash in `caddy.env`.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `paulwoods/room-layout`, via the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
