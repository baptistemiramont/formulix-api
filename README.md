<div align="center">
  <img src=".github/readme/icon.svg" alt="Formulix icon" width="112" height="112">
  <h1>Formulix API</h1>
  <p>
    <strong>The data behind Formulix.</strong><br>
    Drivers, teams, circuits and standings from more than 70 years of Formula 1, kept up to date from race results and served to the Formulix app.
  </p>
  <p>
    <em>An independent, non-commercial fan project, not affiliated with Formula 1. See the <a href="#disclaimer">disclaimer</a>.</em>
  </p>
  <p>
    <a href="https://formulix.baptistemiramont.fr"><strong>Open the app</strong></a>
    |
    <a href="#features">Features</a>
    |
    <a href="#getting-started">Getting started</a>
  </p>
  <p>
    <a href="https://github.com/baptistemiramont/formulix-api/actions/workflows/prod-deploy.yml"><img alt="Deploy status" src="https://github.com/baptistemiramont/formulix-api/actions/workflows/prod-deploy.yml/badge.svg"></a>
    <img alt="Node.js" src="https://img.shields.io/badge/Node.js-24-5FA04E?logo=nodedotjs&logoColor=white">
    <img alt="Express" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white">
    <img alt="MySQL" src="https://img.shields.io/badge/MySQL-9.7-4479A1?logo=mysql&logoColor=white">
    <img alt="Sequelize" src="https://img.shields.io/badge/Sequelize-52B0E7?logo=sequelize&logoColor=white">
  </p>
</div>

## Features

- **Searchable lists**: every driver who started a Grand Prix since 1950, every team and every circuit, in the order the app shows them, searched by name, filtered and served 24 to a page, each filter's options counted under the others.
- **Driver pages**: podiums, GP starts and world titles recomputed from race results, wins and pole positions Grand Prix by Grand Prix, fastest laps since 2004, retirements, best finish, firsts, recent form, duels with each teammate season by season and wins and podiums added up start after start, with the driver's identity, portrait and its credit, teams and championship position season by season.
- **Team pages**: every name a team raced under, from Tyrrell to Mercedes, its constructors' titles under any of them, its wins and pole positions, its drivers and its championship position season by season.
- **Circuit pages**: the record of each circuit, with the winner, team and pole position of every Grand Prix it hosted, and its position on the globe.
- **Standings**: the drivers' and constructors' championships of every season, back to 1950 and 1958, with everyone's place and points after each round and each driver's race result at every Grand Prix; a title counts as soon as no one can catch its leader.
- **Next Grand Prix**: its round, race day and race start, read from the calendar a few times a day.
- **Records**: Formula 1 since 1950 in numbers and its all-time records, shared by everyone tied on them, with each team's share of wins season by season.
- **Offline copy**: in a single answer, every page the app shows, for it to work without a connection from the first visit.
- **Grand Prix reminders**: a push notification three days before each race day, at 10 am in the device's time zone.
- **Images in WebP**: the drivers' cutouts and free photos and the teams' logos, converted and served by the API.
- **Weekly refresh**: every Monday, the race results, standings and circuits are rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and committed as snapshots, which every deployment seeds.

The routes and their answers are described in [`documents/api.md`](documents/api.md).

## Tech stack

| Area | Tools |
| --- | --- |
| Server | [Node.js](https://nodejs.org), [Express](https://expressjs.com) |
| Data | [MySQL](https://www.mysql.com), [Sequelize](https://sequelize.org) |
| Sources | [Jolpica-F1](https://github.com/jolpica/jolpica-f1), [Wikipedia](https://www.wikipedia.org) and [Wikidata](https://www.wikidata.org) for the photos |
| Reminders | [web-push](https://github.com/web-push-libs/web-push) |
| Images | [sharp](https://sharp.pixelplumbing.com) |
| Security | [helmet](https://helmetjs.github.io), [cors](https://github.com/expressjs/cors), [express-rate-limit](https://github.com/express-rate-limit/express-rate-limit) |
| Quality | [ESLint](https://eslint.org), the Node.js test runner |
| Delivery | GitHub Actions, Docker Compose, nginx |

## Getting started

The API runs in Docker, beside its MySQL database.

Requirements: Docker with Compose, and Node.js 24 with npm for the scripts.

1. Set the environment variables:

    ```sh
    cp .env.example .env
    ```

    | Variable | Description |
    | --- | --- |
    | `API_PORT` | Port the API listens on, on the host's loopback: 3000, the one `site.nginx` passes the requests to |
    | `API_URL` | Base URL the API serves its images from |
    | `API_START_COMMAND` | `npm run dev` for development; left empty, the API starts for production |
    | `DB_ROOT_PASSWORD`, `DB_NAME` | MySQL's root password, which never leaves the database container, and the database |
    | `DB_USER`, `DB_PASSWORD` | The database's owner, under whom the migrations and seeds run |
    | `DB_APP_USER`, `DB_APP_PASSWORD` | The API's user, `formulix_app` unless set otherwise, who may only read and write rows |
    | `DB_HOST`, `DB_DIALECT` | `formulix_db`, the database service, and `mysql` |
    | `API_KEY` | Key the app sends with every request |
    | `REFRESH_TOKEN` | Bearer token of the refreshes' admin routes |
    | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` | Keys of the reminders, from `npx web-push generate-vapid-keys` |

2. Start the containers, which returns once the database and the API answer:

    ```sh
    npm run up
    ```

3. Run the migrations, then seed the database from the snapshots in `data/`:

    ```sh
    npm run migrate
    npm run seed
    ```

4. Add the pre-commit hook, which runs ESLint on staged files:

    ```sh
    cp git/pre-commit .git/hooks
    ```

### Scripts

| Command | Description |
| --- | --- |
| `npm run up` | Start the containers, returning once the database and the API answer |
| `npm run stop` | Stop the containers, keeping the database |
| `npm run down` | Stop the containers and remove the database |
| `npm run dev` | API with reload on change, as `API_START_COMMAND` runs it |
| `npm run prod` | API for production, as the container starts it without `API_START_COMMAND` |
| `npm run app-user` | Create the API's database user, or bring it up to date, from `DB_APP_USER` and `DB_APP_PASSWORD` |
| `npm run migrate`, `npm run unmigrate` | Run, or undo, every migration, in a one-off container under the database's owner |
| `npm run seed`, `npm run unseed` | Load, or remove, the data of the snapshots, in the same one-off container |
| `npm run lint` | ESLint over the whole project |
| `npm test` | The tests, with the Node.js test runner |
| `npm run refresh-figures` | Rebuild the drivers, their standings and race results ([Data](documents/data.md)) |
| `npm run refresh-circuits` | Rebuild the circuits and the Grands Prix they hosted |
| `npm run refresh-constructors-standings` | Rebuild the constructors' standings |
| `npm run refresh-round-standings` | Add the standings after the latest rounds |
| `npm run fetch-portraits` | Take the free photos of the drivers without a portrait |
| `npm run convert-images` | Convert the images dropped by hand to WebP |

A refresh takes `--snapshot` to only write its snapshot, without sending it to the API.

MySQL publishes no port on the host: query it from its own container, `docker exec -it formulix_db mysql --user=root --password formulix`.

## Project structure

```text
app.js          Express app: security headers, rate limit, routes
index.js        Server start and reminders' schedule
config/         Database configuration for Sequelize
controllers/    The request read and the response sent, one controller per resource, the admin routes beside them
data/           Snapshots the refreshes write and the seeders load, the teams written by hand, the portraits' credits
database/       Database connection, and the script that creates the API's database user
jobs/           Grand Prix reminders, checked every five minutes
middlewares/    API key, refresh token, errors and the images' former addresses
migrations/     Schema, one migration per change
models/         Sequelize models
routers/        Routes under /api/v1
scripts/        Refreshes, portraits, image conversion and the pre-commit lint
seeders/        Load the snapshots into the database
services/       Reads and writes on the database, one service per resource
utils/          Race results, standings, championships, lists, refreshes, snapshots and the requests to the admin routes and to Jolpica, with their tests
assets/images/  Drivers' cutouts and photos, teams' logos
documents/      API routes, data, security, schema and ADRs
git/            Pre-commit hook
```

## Deployment

Every push to `main` runs the checks, lint, tests and an audit that turns down any known vulnerability of the production dependencies, moderate ones included, then copies the code to the server over rsync and restarts the containers. Docker starts the API and the database again after a crash or a reboot of the server. The database outlives deployments: only the pending migrations run, and the derived data is seeded again from the snapshots of the last refresh ([ADR 0001](documents/adr/0001-persistent-database.md), [ADR 0002](documents/adr/0002-snapshots-committed-by-the-refresh.md)). The `Race results refresh` workflow runs every Monday and on demand. The nginx virtual host lives in [`site.nginx`](site.nginx).

## Documentation

- [API routes](documents/api.md): lists, next Grand Prix, records, offline copy and reminders
- [Data](documents/data.md): database, teams, images, portraits and the refreshes
- [Security](documents/security.md): what guards the API, layer by layer
- [Entity Relationship Diagram](documents/er.md)
- [ADR 0001: Persistent database](documents/adr/0001-persistent-database.md)
- [ADR 0002: Snapshots committed by the refresh](documents/adr/0002-snapshots-committed-by-the-refresh.md)
- [ADR 0003: Database reached with least privilege](documents/adr/0003-database-reached-with-least-privilege.md)
- [Glossary](CONTEXT.md)

## Credits

- Race results, standings, circuits and calendars from [Jolpica-F1](https://github.com/jolpica/jolpica-f1), the successor of the Ergast API.
- Drivers' photos from [Wikimedia Commons](https://commons.wikimedia.org), each under its own free licence, credited with the photo wherever the API serves it.

## Licence

The code is released under the [MIT License](LICENSE). It does not cover:

- the data in `data/`, drawn for the most part from [Jolpica-F1](https://github.com/jolpica/jolpica-f1), which stays under the [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) licence: it may be shared and adapted for non-commercial use, crediting Jolpica-F1, under the same licence;
- the images in `assets/images`: the drivers' cutouts and the teams' logos belong to their owners, and each photo comes under its own licence, credited in `data/portraits.json`;
- the Formulix name and icon.

## Disclaimer

Formulix is an independent, non-commercial fan project. It is not affiliated with, endorsed by, or associated with Formula One, the FIA, or any official Formula 1 team, sponsor, driver or organisation. F1, FORMULA ONE, FORMULA 1, FIA FORMULA ONE WORLD CHAMPIONSHIP, GRAND PRIX and related marks are trade marks of Formula One Licensing B.V. All logos, names, images and brand references belong to their respective owners.

Formulix is run for no profit, solely for informational and entertainment purposes, and does not intend to infringe on any trade mark or copyright.

---

<p align="center">Made by <a href="https://baptistemiramont.fr">Baptiste Miramont</a></p>
