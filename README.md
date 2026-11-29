# Formulix API 🏎️

## Summary

- [Project Setup](#project-setup)
- [Troubleshoot](#troubleshoot)
- [Database](#database)
- [Lists](#lists)
- [Next Grand Prix](#next-grand-prix)
- [Records](#records)
- [Offline copy](#offline-copy)
- [Images](#images)
- [Teams](#teams)
- [Drivers refresh](#drivers-refresh)
- [Portraits](#portraits)
- [Circuits refresh](#circuits-refresh)
- [Constructors' standings refresh](#constructors-standings-refresh)
- [Standings after each round](#standings-after-each-round)
- [Grand Prix reminders](#grand-prix-reminders)
- [Security](#security)
- Documents
  - [Entity Relationship Diagram](./documents/er.md)
  - [ADR 0001: Persistent database](./documents/adr/0001-persistent-database.md)

## Project Setup

1. Duplicate file and define environnement variables :

   ```sh
   cp .env.example .env
   ```

1. Set the environment variables in the `.env` file: `API_START_COMMAND=npm run dev` starts the API for development, left empty it starts for production

1. Launch the Docker containers with the following command, which returns once the database answers :

   ```sh
   npm run up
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

## Database

The database outlives deployments ([ADR 0001](./documents/adr/0001-persistent-database.md)): a deployment stops the containers without removing their volume, runs the pending migrations, then seeds the derived data again (teams, drivers, circuits, standings) from the snapshots in `data/`, which the refreshes bring up to date. The reminder subscriptions stay.

- Each refresh writes the snapshots it rebuilt, and the `Race results refresh` workflow commits them to main as `github-actions[bot]` ([ADR 0002](./documents/adr/0002-snapshots-committed-by-the-refresh.md)): a deployment seeds the data of the last refresh, never older. That commit starts no deployment. A refresh run by hand writes them too: `git restore data` drops them.

- A schema change comes as a new migration: a migration that has run in production is never edited again.
- Migrations run in the order of their file names compared as text: a `10-…` would run before `2-…` on an empty database.

## Lists

With the API key, `GET /api/v1/drivers`, `/teams` and `/circuits` give each list in the order the app shows it. A query narrows it, the parameters adding up:

| List | Parameters |
| --- | --- |
| Drivers | `search` (first and last names), `team` (a current team's slug, `none` for the drivers without one), `nationality`, `champion=true` |
| Teams | `search` (name and full name), `status` (`active` or `inactive`), `titled=true` |
| Circuits | `search` (name, locality and country), `status` (`active` or `inactive`), `country` |

- A search ignores case and accents, and finds a word from its start: `ham` finds Hamilton, not Graham Hill.
- With `page`, from 1, the answer holds 24 items, and a `meta` with the total, the page count and the options of the drivers' team and nationality and of the circuits' country, each counted under the other parameters. A page past the end gives the last one.
- An unknown value, or a parameter given twice, is turned down with a 400.

## Next Grand Prix

With the API key, `GET /api/v1/calendar/next` gives the Grand Prix whose race start is to come: its season, its round out of the season's `roundCount`, its name, its race day, its race start and its circuit. The calendar comes from [Jolpica-F1](https://github.com/jolpica/jolpica-f1), read again a few times a day and shared with the reminders.

- Once the lights go out, the next Grand Prix takes its place: the answer is never kept past the race start.
- A Grand Prix whose race start Jolpica does not give yet comes with a `null` start, and stays the next one until its race day is over.
- Should Jolpica fail, the last calendar read stands. Without any Grand Prix to come, before the next season's calendar is out, the answer is a 404.

## Records

With the API key, `GET /api/v1/records` gives the totals since 1950, the drivers and those on the grid, the teams and the active ones, the circuits and the active ones, the Grands Prix and the seasons, along with the all-time records: the most World titles, Grand Prix wins, podiums and GP starts for a driver, the most constructors' titles for a team, the most Grands Prix hosted for a circuit.

- A record lists everyone tied on it: Schumacher and Hamilton share the most World titles.
- A winning car shared in the 1950s gives each of its drivers a Grand Prix win.

## Offline copy

With the API key, `GET /api/v1/offline` gives in a single answer what the app keeps to show its pages without a connection: the answers of the routes it shows them from, each by its path under `/api/v1` (`/drivers/lewis-hamilton`, `/standings/drivers?season=1988`, `/drivers?page=3`…), and the images it keeps from the start.

- The answers cover every driver, team and circuit page, the drivers' and constructors' standings of the Current season, with and without its year, and of every season before it, the Records, the whole teams and circuits lists, and each list page by page as it opens. A search or a filter stays out: the app keeps the ones it made online.
- Each answer is the body its route gives: the app files it under the route's address and reads it there as it would online.
- The images are the teams' logos and the drivers' cutouts, with the default ones; the app keeps a free photo once its driver's page was seen.
- The copy weighs about 4.5 MB, some 350 KB once nginx compresses it. Built at the first request, in a few seconds, it is kept in memory until a refresh goes through or the API restarts.
- A single request: the copy hardly uses up the visitor's quota.

## Images

The API serves its images, the drivers' cutouts and photos and the teams' logos, in WebP, at most 440 px wide: a cutout weighs about 22 KB, against 237 KB in PNG, and a photo about 36 KB, against 82 KB in JPEG.

- An image dropped by hand, such as a new driver's cutout in `assets/images/drivers/<slug>.png`, shows as it is until its conversion, which replaces it with a WebP of the same name:

  ```sh
  npm run convert-images
  ```

- The conversion takes [sharp](https://sharp.pixelplumbing.com), a development dependency: the server, installed without them, never converts.
- An address in PNG, JPEG or GIF, such as one a browser kept from before the conversion, leads to the WebP that replaced it.

## Teams

`data/teams.json` holds every team that started a Grand Prix since 1950, written by hand: each with its successive names, the Jolpica constructors it raced as under each of them, and its colour. Race results name a constructor after its chassis and engine: every engine of a chassis goes to the same team, Lotus-Climax and Lotus-Ford to Team Lotus.

- A constructor no team lists shows in the warnings of the refreshes below, such as the first season of a new team: it takes a new entry in `data/teams.json`.
- A team, or one of its names, shows its logo once `assets/images/teams/<slug>.webp` exists, a default one until then ([Images](#images)).

## Drivers refresh

Every driver with a GP start since 1950 is rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) race results and standings: their podiums, GP starts, world titles, fastest laps, retirements, best finish, first GP start and first podium, the results of their latest five Grands Prix while they race, place in the drivers' championship season by season, the teams they raced for and their current team, the one they raced for at the latest Grand Prix, along with their race number, code, date of birth and Wikipedia link. Their race result at every Grand Prix, a place, a retirement or a disqualification with the points it scored and the team of the car, is kept too. They are written to the database through `PUT /api/v1/admin/drivers`, which adds the drivers it does not hold yet, such as a rookie after their first Grand Prix, `PUT /api/v1/admin/driver-standings` and `PUT /api/v1/admin/race-results`, all protected by the `REFRESH_TOKEN` bearer token. The `Race results refresh` workflow runs it every Monday and on demand; a deployment runs none, it seeds the snapshots of the last refresh ([ADR 0002](./documents/adr/0002-snapshots-committed-by-the-refresh.md)).

- The `REFRESH_TOKEN` repository secret must be set: the deployment writes it into the server `.env` and the workflow sends it.
- nginx does not serve the admin routes, so the workflow reaches the API through an SSH tunnel to the server, with the `SERVER_IP`, `SERVER_SSH_KEY` and `SERVER_HOST_KEY` secrets of the deployment.
- The refresh reads every race result at once: a few hundred requests, within the 500 an hour Jolpica allows, where a page per driver would take more than a thousand.
- Every request to Jolpica names Formulix in its User-Agent (`JOLPICA.USER_AGENT` in `utils/constants.js`): Jolpica answers 403 to one sent with Node's own.
- A driver keeps the name, slug and country written in `data/drivers.json`; another takes them from Jolpica, the country from their nationality as `utils/drivers.js` translates it. The refresh lists the nationalities it cannot translate.
- A driver Jolpica gives no nationality, as it may for a rookie after their first Grand Prix, is left out of the API and the snapshots until `data/drivers.json` gives their country: the other drivers are sent, then the refresh fails naming them.
- A driver shows their portrait as [Portraits](#portraits) tells, a default silhouette without one.
- Fastest laps count from 2004 on, the first season Jolpica gives every one of them: a driver without a Grand Prix since has none rather than 0. A retirement is a start the driver stopped before the end of, neither a disqualification nor a car still running too far behind to be classified. A driver's page adds their first win and pole position from the Grands Prix, and gives no career points total, which the points systems since 1950 would make meaningless.
- A season goes with the team the driver ended it with, once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`; the refresh lists the seasons raced for a team Formulix does not follow.
- The leader of a season still running holds the World title once their lead over the second is greater than the points still at stake: 25 for each Grand Prix left and 8 for each sprint left, under today's points system (`POINTS_AT_STAKE` in `utils/constants.js`, to update when the system changes). A lead equal to them is not enough, a tie going to the most wins. The refresh logs the points at stake and the driver who has clinched the title.
- A driver who shared cars in the 1950s has one race result per Grand Prix: their best place, with the points of all their cars.
- The seeders load the drivers from `data/drivers.json`, the standings from `data/driver-standings.json` and the race results from `data/race-results.json`, snapshots each refresh writes. A driver without a GP start stays in them as written. To write them without sending them to the API:

  ```sh
  npm run refresh-figures -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-figures
  ```

## Portraits

A driver shows their cutout, `assets/images/drivers/<slug>.webp`, otherwise the free photo leading their Wikipedia page, otherwise the one their Wikidata item gives, otherwise a default silhouette. A photo comes with its credit, its author and licence, which the API sends along with the driver's image wherever it serves one (`avatarCredit`, `null` for a cutout or the silhouette) and the app shows under the photo on the driver's page.

- The photos are taken by hand, as the snapshots are, for the drivers without a cutout or a photo yet: the script writes them in WebP to `assets/images/drivers/photos` and their credits to `data/portraits.json`.

  ```sh
  npm run fetch-portraits
  ```

- Only a photo in the public domain, or under CC0, CC BY, CC BY-SA, the Free Art License, "Attribution" or "Copyrighted free use", is taken: none asks for more than the credit. The script lists the drivers whose photo asks for more.
- A photo that does not show the driver, such as a car or a helmet, is turned down after looking at it: its file goes to the `rejected` list of `data/portraits.json`, which later runs pass over.

  ```sh
  npm run fetch-portraits -- --reject <slug>…
  ```

## Circuits refresh

Circuits, the Grands Prix they hosted, their winners and pole positions are rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and replace the ones in the database through `PUT /api/v1/admin/circuits`, protected by the same `REFRESH_TOKEN`. The `Race results refresh` workflow runs it right after the drivers.

- A circuit is active when it is on the calendar of the latest season Jolpica knows.
- A circuit's `latitude` and `longitude`, in degrees, are the ones Jolpica gives: the app places it on its map with them.
- A winner, or the driver on pole position, links to their driver once `jolpicaId` is set in `data/drivers.json`, and to the team of their car once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`, over the seasons it raced under that name.
- A driver's page and a team's page count their Grand Prix wins and pole positions, and list the Grands Prix they won or started first, the latest first: a team's are those of its car under any of its names, Brawn's 2009 Australian Grand Prix being one of Mercedes'.
- The seeders load `data/circuits.json`, a snapshot each refresh writes. To write it without sending it to the API:

  ```sh
  npm run refresh-circuits -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-circuits
  ```

## Constructors' standings refresh

Each team's place in the constructors' championship, season by season since 1958, is rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and replaces the standings in the database through `PUT /api/v1/admin/standings`, protected by the same `REFRESH_TOKEN`. Each team's constructors' titles are recounted from them, whichever of its names it won them under. The `Race results refresh` workflow runs it right after the circuits.

- A standing links to its team once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`, over the seasons it raced under that name. The refresh lists the seasons a team still on the grid raced without a standing.
- The leader of a season still running holds the Constructors' title as a driver holds the World title, with 43 points at stake for each Grand Prix left and 15 for each sprint, its two cars finishing first and second.
- The seeders load `data/standings.json`, a snapshot each refresh writes, and count the teams' titles from it. To write it without sending it to the API:

  ```sh
  npm run refresh-standings -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-standings
  ```

## Standings after each round

The drivers' and constructors' standings of `/standings/drivers` and `/standings/teams` come with the season's rounds, each with the name of its Grand Prix, and each standing with its place and points after every one of them (`afterRounds`, `null` before the first round the driver or team raced). A driver's standing also gives their race result at every one of them (`raceResults`, its place or how it ended and its points, `null` at a Grand Prix they were not entered in). They are Jolpica's standings after each round, as the championship counted them then: dropped scores and shared points included, an excluded team unclassified from the first round on.

- Every round since 1950 takes some 2300 requests, about 5 hours at the pace of Jolpica's hourly limit, which the snapshot keeps to: the seeders load them from `data/driver-round-standings.json` and `data/round-standings.json`, a snapshot the `Round standings snapshot` workflow takes on GitHub's runners, run by hand from the Actions tab. It pushes the snapshot to a `round-standings-snapshot-…` branch, to open a pull request from. To take it locally instead:

  ```sh
  npm run refresh-round-standings -- --snapshot
  ```

- A refresh only fetches the rounds from the snapshot's last one on, the current season's as a rule, adds them to the snapshot and sends them through `PUT /api/v1/admin/round-standings`, protected by the same `REFRESH_TOKEN`: the rounds it sends are replaced, the others kept. The `Race results refresh` workflow runs it after the constructors' standings. To run it by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-round-standings
  ```

- A rookie missing from `data/drivers.json` takes the slug the drivers' refresh gives them, which writes them to it in the same run.

## Grand Prix reminders

A device that subscribed from the app gets a push notification three days before each race day, at 10 am in its time zone, giving the race start in that time zone. The API reads the calendar from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and checks every five minutes which reminders are due; the app writes their text.

- With the API key, `GET /api/v1/reminders/key` gives the VAPID public key, `PUT /api/v1/reminders/subscription` saves a device's push subscription with its time zone, and `DELETE /api/v1/reminders/subscription` removes it.
- The API only sends to the push services of Chrome, Chromium, Safari, Firefox and Edge.
- The `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` repository secrets must be set: the deployment writes them into the server `.env`. Without them, no reminder is sent. To generate a pair:

  ```sh
  npx web-push generate-vapid-keys
  ```

- New keys break every subscription: each device has to subscribe again from the app.

## Security

What guards the API, layer by layer, and what each layer is worth:

- **API key**: the app sends it with each request, so it ships in the app's public bundle. It is no secret: it only tells the app's requests from casual ones.
- **nginx filter**: `site.nginx` turns down requests without a baptistemiramont.fr referer or with a command-line user agent. The client sets both headers: this discourages naive scraping and guards nothing.
- **Rate limit**: 200 requests per 15 minutes for each visitor, told apart by the address nginx appends to `X-Forwarded-For`; images do not count. This is what bounds a client's load. It applies unless `NODE_ENV` is `development`, as does the CORS policy that only lets `https://formulix.baptistemiramont.fr` read the answers.
- **Refreshes**: the admin routes answer only the `REFRESH_TOKEN` bearer token, compared in constant time, and nginx does not serve them: the workflow reaches them through an SSH tunnel.
- **Reminders**: the API only sends to the push services it knows, so a subscription cannot make it call any other host.
- **Errors**: a server failure answers `Internal Server Error`, its details stay in the logs.
- **Headers**: helmet sets the security headers; `Cross-Origin-Resource-Policy: same-site` lets the app show the images.
- **Containers**: the API and MySQL only listen on the server's loopback, behind nginx, and the API runs as the image's unprivileged `node` user.
- **Delivery**: lint, tests and an audit of the production dependencies run on each pull request and before each deployment. The workflows get a read-only token and use actions pinned to a commit, which Dependabot keeps up to date. `.git` and the development dependencies stay off the server.
- **Server identity**: the workflows check the server's host key against the `SERVER_HOST_KEY` repository secret, the line `cat /etc/ssh/ssh_host_ed25519_key.pub` prints on the server. Without it, they trust the key the server presents and warn about it.
