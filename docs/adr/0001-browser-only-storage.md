# Browser-only storage, no backend

Status: superseded by [0002](0002-postgres-storage.md).

Houses are stored only in the browser (IndexedDB) on the device that entered them, and moved between devices by exporting and importing a per-House save-file. Unlike the other apps on the same server (which use Postgres behind a backend), room-layout has no server-side storage: measuring happens on a phone in rooms with weak Wi-Fi, there is a single user, and a server holding no data needs no auth or securing. A sync server can be added later if moving save-files by hand becomes a chore.
