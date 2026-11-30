# Database reached with least privilege, migrations in a one-off container

The API used to connect as the database's owner, who holds every right on it, `DROP` included, and its container received the MySQL root password it never used. It also mounted the whole project, `.env` included, so whatever ran in it could read every password of the server. Yet once running, the API only reads and writes rows: no query of its own alters the schema, and the refreshes replace data with `DELETE` and `INSERT`.

The API now connects as an application user, `formulix_app`, granted `SELECT`, `INSERT`, `UPDATE` and `DELETE` on its database and nothing more. The owner only serves the migrations and seeds, which run in a container started for one command and removed after it. The API's container sees neither the owner's password nor root's: its environment lacks them, its code is mounted read-only and an empty file stands in place of `.env`.

## Consequences

- `database/app-user.sh` creates the application user, or brings its password and rights up to date. MySQL runs it on a new data directory, and each deployment runs it again on the live one, which outlives deployments ([ADR 0001](./0001-persistent-database.md)): it runs inside the database container, so the root password never leaves it.
- A deployment starts the database first, gives it its application user, then starts the API: the API never reaches for a user that does not exist yet.
- `DB_APP_PASSWORD` is a repository secret of its own, written to the server's `.env` by the deployment.
- A query the API would need beyond rows, a temporary table or a `TRUNCATE`, fails: it either belongs to a migration, or the grant widens on purpose, in `database/app-user.sh`.
- MySQL publishes no port on the host: neither the API nor the migrations go through it, and `docker exec` reaches MySQL from the host.

## Considered options

- Both users in the API's container, the Node process connecting as the application user: simpler, but code run through a flaw in the API would read the owner's password from the environment and get the schema with it.
- Users created by a migration: the owner may not create users, and handing it that right undoes the separation.
