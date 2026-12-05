# Persistent database, derived data rebuilt at each deployment

Until the Grand Prix reminders, every deployment wiped the database (`docker compose down -v`) and rebuilt it from the migrations, the seeders and the Jolpica refreshes: everything it held could be rebuilt, so migrations were edited in place. Reminder subscriptions are the first data the API cannot rebuild, so the database now survives deployments: a deployment stops the containers without removing their volume, runs the pending migrations, then empties and seeds the derived data again (`db:seed:undo:all`, `db:seed:all`), which the refreshes bring up to date as before.

## Consequences

- A migration that has run in production is never edited again: every schema change comes as a new migration, written for tables that already hold rows.
- `TABLE_NAMES` follows the current schema: a migration naming a table that a later one renamed writes out the name the table had when it ran. That is the only edit an earlier migration takes, as it changes nothing it runs.
- Migrations now pile up, and sequelize-cli runs them in the order of their file names compared as text: past `9-…`, a plain number would run before `2-…` on an empty database.
- Seeded rows get new ids at each deployment: nothing may keep the id of a derived row across deployments, slugs are what lasts.
- `mysql:latest` would upgrade a live data directory whenever the server pulls a newer image: the MySQL version is worth pinning to the one the server runs.
- The server ran 9.1, an Innovation release no longer patched: the version is pinned to the 9.7 LTS instead, which upgrades the data directory in place at its first start and cannot go back, so a dump of the database comes first.

## Considered options

- A file outside the database for the subscriptions: the database stayed disposable, but the API's data was split over two stores.
- Losing the subscriptions at each deployment, each device subscribing again when the app opens: a device that does not open the app between a deployment and a Grand Prix misses its reminder.
