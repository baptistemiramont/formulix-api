# Data

[Back to Home](../README.md)

Where the API's data comes from, how the refreshes bring it up to date and how the database keeps it.

## Database

The database outlives deployments ([ADR 0001](./adr/0001-persistent-database.md)): a deployment stops the containers without removing their volume, runs the pending migrations, then seeds the derived data again (teams, drivers, circuits, standings, race results) from the snapshots in `data/`, which the refreshes bring up to date. The reminder subscriptions stay.

- Each refresh writes the snapshots it rebuilt, and the `Race results refresh` workflow commits them to main as `github-actions[bot]` ([ADR 0002](./adr/0002-snapshots-committed-by-the-refresh.md)): a deployment seeds the data of the last refresh, never older. That commit starts no deployment. A refresh run by hand writes them too: `git restore data` drops them.

- A schema change comes as a new migration: a migration that has run in production is never edited again.
- Migrations run in the order of their file names compared as text: a `10-…` would run before `2-…` on an empty database.

## Teams

`data/teams.json` holds every team that started a Grand Prix since 1950, written by hand: each with its successive names, the Jolpica constructors it raced as under each of them, and its colour. Race results name a constructor after its chassis and engine: every engine of a chassis goes to the same team, Lotus-Climax and Lotus-Ford to Team Lotus.

- A constructor no team lists shows in the warnings of the refreshes below, such as the first season of a new team: it takes a new entry in `data/teams.json`.
- A team, or one of its names, shows its logo once `assets/images/teams/<slug>.webp` exists, a default one until then ([Images](#images)).

## Images

The API serves its images, the drivers' cutouts and photos and the teams' logos, in WebP, at most 440 px wide: a cutout weighs about 22 KB, against 237 KB in PNG, and a photo about 36 KB, against 82 KB in JPEG.

- An image dropped by hand, such as a new driver's cutout in `assets/images/drivers/<slug>.png`, shows as it is until its conversion, which replaces it with a WebP of the same name:

  ```sh
  npm run convert-images
  ```

- The conversion takes [sharp](https://sharp.pixelplumbing.com), a development dependency: the server, installed without them, never converts.
- An address in PNG, JPEG or GIF, such as one a browser kept from before the conversion, leads to the WebP that replaced it.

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

## Drivers refresh

Every driver with a GP start since 1950 is rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) race results and standings: their podiums, GP starts, world titles, fastest laps, retirements, best finish, first GP start and first podium, the results of their latest five Grands Prix while they race, place in the drivers' championship season by season, the teams they raced for and their current team, the one they raced for at the latest Grand Prix, along with their race number, code, date of birth and Wikipedia link. Their race result at every Grand Prix, a place, a retirement or a disqualification with the points it scored, their place on the starting grid and the team of the car, is kept too. They are written to the database through `PUT /api/v1/admin/drivers`, which adds the drivers it does not hold yet, such as a rookie after their first Grand Prix, `PUT /api/v1/admin/driver-standings` and `PUT /api/v1/admin/race-results`, all protected by the `REFRESH_TOKEN` bearer token. The `Race results refresh` workflow runs it every Monday and on demand; a deployment runs none, it seeds the snapshots of the last refresh ([ADR 0002](./adr/0002-snapshots-committed-by-the-refresh.md)).

- The `REFRESH_TOKEN` repository secret must be set: the deployment writes it into the server `.env` and the workflow sends it.
- nginx does not serve the admin routes, so the workflow reaches the API through an SSH tunnel to the server, with the `SERVER_IP`, `SERVER_SSH_KEY` and `SERVER_HOST_KEY` secrets of the deployment.
- The refresh reads every race result at once: a few hundred requests, within the 500 an hour Jolpica allows, where a page per driver would take more than a thousand.
- Every request to Jolpica names Formulix in its User-Agent (`JOLPICA.USER_AGENT` in `utils/constants.js`): Jolpica answers 403 to one sent with Node's own.
- A driver keeps the name, slug and nationality written in `data/drivers.json`, a country's name; another takes them from Jolpica, whose nationality `utils/drivers.js` translates into a country's name. The refresh lists the nationalities it cannot translate.
- A driver Jolpica gives no nationality, as it may for a rookie after their first Grand Prix, is left out of the API and the snapshots until `data/drivers.json` gives their nationality: the other drivers are sent, then the refresh fails naming them.
- A driver shows their portrait as [Portraits](#portraits) tells, a default silhouette without one.
- Fastest laps count from 2004 on, the first season Jolpica gives every one of them: a driver without a Grand Prix since has none rather than 0. A retirement is a start the driver stopped before the end of, neither a disqualification nor a car still running too far behind to be classified. Jolpica marks as withdrawn some drivers who stopped after covering laps, Lauda in Japan 1976 after two: their race result is a retirement, which every count takes as a start. A driver's page adds their first win and pole position from the Grands Prix, and gives no career points total, which the points systems since 1950 would make meaningless.
- A season goes with the team the driver ended it with, once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`; the refresh lists the seasons raced for a team Formulix does not follow.
- The leader of a season still running holds the World title once their lead over the second is greater than the points still at stake: 25 for each Grand Prix left and 8 for each sprint left, under today's points system (`POINTS_AT_STAKE` in `utils/constants.js`, to update when the system changes). A lead equal to them is not enough, a tie going to the most wins. The refresh logs the points at stake and the driver who has clinched the title.
- A driver who shared cars in the 1950s has one race result per Grand Prix: their best place, with the points of all their cars.
- A driver's page pits them against each teammate, season by season, from the race results: who finished ahead, who started ahead on the grid, and the points each scored at the Grands Prix they raced together. A teammate is the other driver of a team that ran exactly two cars at that Grand Prix: Jolpica names a team after the chassis, so customers racing it in the 1950s and 1960s would otherwise count as teammates. The grid stands for qualifying, which Jolpica only gives from 1994 on.
- The seeders load the drivers from `data/drivers.json`, the standings from `data/driver-standings.json` and the race results from `data/race-results.json`, snapshots each refresh writes. A driver without a GP start stays in them as written. To write them without sending them to the API:

  ```sh
  npm run refresh-figures -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-figures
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

Each team's place in the constructors' championship, season by season since 1958, is rebuilt from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and replaces the standings in the database through `PUT /api/v1/admin/constructors-standings`, protected by the same `REFRESH_TOKEN`. Each team's constructors' titles are recounted from them, whichever of its names it won them under. The `Race results refresh` workflow runs it right after the circuits.

- A standing links to its team once one of its names lists the constructor in `jolpicaIds` in `data/teams.json`, over the seasons it raced under that name. The refresh lists the seasons a team still on the grid raced without a standing.
- The leader of a season still running holds the Constructors' title as a driver holds the World title, with 43 points at stake for each Grand Prix left and 15 for each sprint, its two cars finishing first and second.
- The seeders load `data/constructors-standings.json`, a snapshot each refresh writes, and count the teams' titles from it. To write it without sending it to the API:

  ```sh
  npm run refresh-constructors-standings -- --snapshot
  ```

- To run the refresh by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-constructors-standings
  ```

## Standings after each round

The drivers' and constructors' standings of `/standings/drivers` and `/standings/teams` come with the season's rounds, each with the name of its Grand Prix, and each standing with its place and points after every one of them (`afterRounds`, `null` before the first round the driver or team raced). A driver's standing also gives their race result at every one of them (`raceResults`, its place or how it ended and its points, `null` at a Grand Prix they were not entered in). They are Jolpica's standings after each round, as the championship counted them then: dropped scores and shared points included, an excluded team unclassified from the first round on.

- Every round since 1950 takes some 2300 requests, about 5 hours at the pace of Jolpica's hourly limit, which the snapshot keeps to: the seeders load them from `data/driver-round-standings.json` and `data/constructors-round-standings.json`, a snapshot the `Round standings snapshot` workflow takes on GitHub's runners, run by hand from the Actions tab. It pushes the snapshot to a `round-standings-snapshot-…` branch, to open a pull request from. To take it locally instead:

  ```sh
  npm run refresh-round-standings -- --snapshot
  ```

- A refresh only fetches the rounds from the snapshot's last one on, the current season's as a rule, adds them to the snapshot and sends them through `PUT /api/v1/admin/round-standings`, protected by the same `REFRESH_TOKEN`: the rounds it sends are replaced, the others kept. The `Race results refresh` workflow runs it after the constructors' standings. To run it by hand:

  ```sh
  API_URL=http://localhost:3000 REFRESH_TOKEN=... npm run refresh-round-standings
  ```

- A rookie missing from `data/drivers.json` takes the slug the drivers' refresh gives them, which writes them to it in the same run.
