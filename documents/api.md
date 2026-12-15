# API routes

[Back to Home](../README.md)

Every route below sits under `/api/v1` and answers only the API key, sent in the `APIKey` header, except the admin routes, which answer only the `REFRESH_TOKEN` bearer token, and the health route, which answers anyone. The images, the drivers' cutouts and photos and the teams' logos, are served outside it under `/assets/images`, without the key and outside the rate limit ([Images](./data.md#images)).

## Routes

| Route | Answer |
| --- | --- |
| `GET /drivers`, `/teams`, `/circuits` | Each list in the order the app shows it, searched, filtered and paged ([Lists](#lists)) |
| `GET /drivers/:slug` | A driver's page: figures, firsts, recent form, identity, teams, standings, teammate duels, career progression, wins and pole positions |
| `GET /teams/:slug` | A team's page: names, drivers, constructors' standings, wins and pole positions |
| `GET /circuits/:slug` | A circuit's page: its record and every Grand Prix it hosted, with its winners and pole position |
| `GET /standings/drivers`, `/standings/teams` | A season's championship, the current one without `season`, with the standings after each round and the drivers' race results |
| `GET /calendar/next` | The next Grand Prix ([Next Grand Prix](#next-grand-prix)) |
| `GET /records` | Formula 1 since 1950 in numbers, its all-time records and each team's share of wins season by season ([Records](#records)) |
| `GET /offline` | Every answer the app keeps to work offline ([Offline copy](#offline-copy)) |
| `GET /reminders/key`, `PUT` and `DELETE /reminders/subscription` | The reminders' public key and a device's subscription ([Grand Prix reminders](#grand-prix-reminders)) |
| `PUT /admin/…` | The refreshes, with the `REFRESH_TOKEN` ([Data](./data.md)) |
| `GET /health` | `200` once the API reaches its database through its own user, `503` without the cause otherwise, for the container's healthcheck |

## Lists

With the API key, `GET /api/v1/drivers`, `/teams` and `/circuits` give each list in the order the app shows it. A query narrows it, the parameters adding up:

| List | Parameters |
| --- | --- |
| Drivers | `search` (first and last names), `team` (a current team's slug, `none` for the drivers without one), `nationality`, `champion=true` |
| Teams | `search` (name and full name), `status` (`active` or `inactive`), `titled=true` |
| Circuits | `search` (name, locality and country), `status` (`active` or `inactive`), `country` |

- A search ignores case and accents, and finds a word from its start: `ham` finds Hamilton, not Graham Hill.
- With `page`, from 1, the answer holds 24 items, and a `meta` with the total, the page count and the options of the drivers' team and nationality and of the circuits' country, each counted under the other parameters. A page past the end gives the last one.
- A `status`, `champion` or `titled` outside its values, a `page` that is not a whole number from 1, a search over 100 characters, or a parameter given twice is turned down with a 400. A team, nationality or country that no item takes leaves the list empty.

## Next Grand Prix

With the API key, `GET /api/v1/calendar/next` gives the Grand Prix whose race start is to come: its season, its round out of the season's `roundCount`, its name, its race day, its race start and its circuit. The calendar comes from [Jolpica-F1](https://github.com/jolpica/jolpica-f1), read again a few times a day and shared with the reminders.

- Once the lights go out, the next Grand Prix takes its place: the answer is never kept past the race start.
- A Grand Prix whose race start Jolpica does not give yet comes with a `null` start, and stays the next one until its race day is over.
- Should Jolpica fail, the last calendar read stands. Without any Grand Prix to come, before the next season's calendar is out, the answer is a 404.

## Records

With the API key, `GET /api/v1/records` gives the totals since 1950, the drivers and those on the grid, the teams and the active ones, the circuits and the active ones, the Grands Prix and the seasons, along with the all-time records: the most World titles, Grand Prix wins, podiums and GP starts for a driver, the most constructors' titles for a team, the most Grands Prix hosted for a circuit.

- A record lists everyone tied on it: Schumacher and Hamilton share the most World titles.
- The answer also gives each team's share of wins season by season (`sharesOfWins`): the 8 teams that won the most, each with its colour and wins, then each season's Grands Prix and the wins of each of them, in the same order, and of the others together. A team counts under any of its names, and a car shared in the 1950s gives it a single win.
- A winning car shared in the 1950s gives each of its drivers a Grand Prix win.

## Offline copy

With the API key, `GET /api/v1/offline` gives in a single answer what the app keeps to show its pages without a connection: the answers of the routes it shows them from, each by its path under `/api/v1` (`/drivers/lewis-hamilton`, `/standings/drivers?season=1988`, `/drivers?page=3`…), and the images it keeps from the start.

- The answers cover every driver, team and circuit page, the drivers' and constructors' standings of the Current season, with and without its year, and of every season before it, the Records, the whole teams and circuits lists, and each list page by page as it opens. A search or a filter stays out: the app keeps the ones it made online.
- Each answer is the body its route gives: the app files it under the route's address and reads it there as it would online.
- The images are the teams' logos and the drivers' cutouts, with the default ones; the app keeps a free photo once its driver's page was seen.
- The copy weighs about 4.5 MB, some 350 KB once nginx compresses it. Built at the first request, in a few seconds, it is kept in memory until a refresh goes through or the API restarts.
- A single request: the copy hardly uses up the visitor's quota.

## Grand Prix reminders

A device that subscribed from the app gets a push notification three days before each race day, at 10 am in its time zone, giving the race start in that time zone. The API reads the calendar from [Jolpica-F1](https://github.com/jolpica/jolpica-f1) and checks every five minutes which reminders are due; the app writes their text.

- With the API key, `GET /api/v1/reminders/key` gives the VAPID public key, `PUT /api/v1/reminders/subscription` saves a device's push subscription with its time zone, and `DELETE /api/v1/reminders/subscription` removes it.
- The API only sends to the push services of Chrome, Chromium, Safari, Firefox and Edge.
- The `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` repository secrets must be set: the deployment writes them into the server `.env`. Without them, no reminder is sent. To generate a pair:

  ```sh
  npx web-push generate-vapid-keys
  ```

- New keys break every subscription: each device has to subscribe again from the app.
