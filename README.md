# Formulix API 🏎️

## Summary

- [Project Setup](#project-setup)
- [Troubleshoot](#troubleshoot)
- [Driver figures refresh](#driver-figures-refresh)
- [Circuits refresh](#circuits-refresh)
- [Constructors' standings refresh](#constructors-standings-refresh)
- Documents
  - [Entity Relationship Diagram](./documents/er.md)

## Project Setup

1. Duplicate file and define environnement variables :

   ```sh
   cp .env.example .env
   ```

1. Set the environment variables in the `.env` file

1. Launch the Docker containers with the following command :

   ```sh
   npm run up.dev
   ```

1. Run database migrations :

   ```sh
   npm run migrate
   ```

1. Seed database :

   ```sh
   npm run seed
   ```

## Troubleshoot

- Unseed database

  ```sh
  npm run unseed
  ```

- Unmigrate database

  ```sh
  npm run unmigrate
  ```

- Down containers and remove volumes (data)

  ```sh
  npm run down
  ```

## Driver figures refresh

Podiums, GP starts, world titles and each driver's place in the drivers' championship, season by season, are recomputed from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) race results and standings, along with the driver's race number, code, date of birth and Wikipedia link. They are written to the database through `PUT /api/v1/admin/figures` and `PUT /api/v1/admin/driver-standings`, protected by the `REFRESH_TOKEN` bearer token. The `Race results refresh` workflow runs it every Monday, after each production deployment, and on demand.

- The `REFRESH_TOKEN` repository secret must be set: the deployment writes it into the server `.env` and the workflow sends it.
- nginx only lets requests from baptistemiramont.fr through, so the workflow reaches the API through an SSH tunnel to the server, with the `SERVER_IP` and `SERVER_SSH_KEY` secrets of the deployment.
- A driver is refreshed once `jolpicaId` is set in `data/drivers.json`. A season goes with the team the driver ended it with, once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`; the refresh lists the seasons raced for a team Formulix does not follow.
- The seeders load the figures and identity from `data/drivers.json`, and the standings from `data/driver-standings.json`, snapshots the workflow brings up to date after each deployment. To take new ones:

  ```sh
  npm run refresh-figures -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-figures
  ```

## Circuits refresh

Circuits, the Grands Prix they hosted, their winners and pole positions are rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and replace the ones in the database through `PUT /api/v1/admin/circuits`, protected by the same `REFRESH_TOKEN`. The `Race results refresh` workflow runs it right after the driver figures.

- A circuit is active when it is on the calendar of the latest season Jolpica knows.
- A winner links to their driver once `jolpicaId` is set in `data/drivers.json`, and their team once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`, over the seasons it raced under that name.
- The seeders load `data/circuits.json`, a snapshot the workflow brings up to date after each deployment. To take a new one:

  ```sh
  npm run refresh-circuits -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-circuits
  ```

## Constructors' standings refresh

Each team's place in the constructors' championship, season by season since 1958, is rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and replaces the standings in the database through `PUT /api/v1/admin/standings`, protected by the same `REFRESH_TOKEN`. Each team's constructors' titles are recounted from them, whichever of its names it won them under. The `Race results refresh` workflow runs it right after the circuits.

- A standing links to its team once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`, over the seasons it raced under that name. The refresh lists the seasons a team raced without a standing.
- The seeders load `data/standings.json`, a snapshot the workflow brings up to date after each deployment, and count the teams' titles from it. To take a new one:

  ```sh
  npm run refresh-standings -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-standings
  ```
