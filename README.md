# Room Layout

Measure a house room by room and get a floor plan. Walk each Room with the wall on your right, typing each Wall's length and any Corner that isn't 90°; place the Rooms on a Floor Plan, where they snap together with their Shared Walls between them; then export the plan.

## Features

- **Rooms** from measured Wall lengths and Corner angles, closed by a calculated last Wall or with every Wall measured and the Closure Gap spread across them.
- **Floor Plans**: drag Rooms into place and they snap to their neighbours; rotate in 90° steps, lock a Room once it's right, and see another Floor faintly underneath to line up stairs.
- **Walls with thickness**: Shared and External Walls drawn to scale, each thickness editable.
- **Doors, Windows, Archways and Fireplaces** placed on a Wall by distance and width, shown from both sides of a Shared Wall; **Stub Walls** standing off a Wall into the Room.
- **Labels** for name, area, ceiling height, Wall number and length and Opening width, each toggled, with adjustable text size and a colour legend.
- **Export** to DXF (each kind of geometry on its own layer), SVG at 1:48, and PDF.
- **Undo and redo**, and a save-file per House to import, export or keep as a backup.

Houses are stored on the server, in Postgres, so every device sees the same ones; the app needs a connection to load and save them. See [docs/adr/0002-postgres-storage.md](docs/adr/0002-postgres-storage.md). The words used throughout (Room, Wall, Shared Wall, Opening, ...) are defined in [GLOSSARY.md](GLOSSARY.md).

## Development

Requires Node.js and a Postgres to talk to, found through the standard `PGHOST`, `PGUSER`, `PGPASSWORD` and `PGDATABASE` variables:

```sh
docker compose up -d   # Postgres, from docker-compose.yml
export PGHOST=localhost PGUSER=postgres PGPASSWORD=dev

npm install
npm run dev        # app and API at http://localhost:5173/
npm test           # unit tests (Vitest)
npm run typecheck
npm run build      # production build: the app into dist/, the server into dist-server/
npm start          # serve both, on $PORT (default 80)
```

The app is React and TypeScript, built with Vite. Domain logic lives in `src/core/` as pure functions with tests alongside; the screens are in `src/`. The server (`server/`) is plain Node: it serves the built app and the Houses API, and creates its one table on first use.

## Docker

The `Dockerfile` builds the app and the server and runs them with Node on port 8080, connecting to Postgres from the `PG*` variables:

```sh
docker build -t paulwoods/room-layout:<version> .
docker run -p 8080:8080 -e PGHOST=... -e PGUSER=... -e PGPASSWORD=... -e PGDATABASE=... paulwoods/room-layout:<version>
```

## License

Copyright 2026 Paul Woods. Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE).
