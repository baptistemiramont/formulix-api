# Snapshots committed by the refresh

A deployment seeds the derived data from the snapshots in `data/` ([ADR 0001](./0001-persistent-database.md)), then the `Race results refresh` workflow brings it up to date, which takes some 20 minutes within Jolpica's rate limits. The snapshots were only taken by hand, so for those 20 minutes the site went back to the last one: in November 2026, the drivers' standings after round 15 while round 19 had been raced. Each refresh now writes the snapshots it rebuilt, and the workflow commits them to main: a deployment seeds the data of the last refresh, and the site no longer goes back in time.

## Consequences

- main gets a commit from `github-actions[bot]` after each refresh that changed something, "Snapshots up to date with round …": one a week outside deployments.
- Pushed with the workflow's token, that commit starts no workflow: no deployment follows it, the next one carries it.
- A branch catches up with these commits like any other: the snapshots are generated, a conflict on them is solved by taking main's.
- Only the job that commits holds a token that may push, and none of the server's secrets: the refresh hands it the snapshots as an artifact.
- A commit merged on main during a refresh goes first; one that changed the same snapshots wins, and the next refresh catches up.
- A deployment starts from what the last refresh saw, and since November 2026 runs no refresh of its own: one that failed, as every one did once Jolpica turned down Node's own User-Agent on 23 November, marked the deployment failed though the API was up. A race run since the last refresh shows with the next Monday's.

## Considered options

- Refreshing before the seed, on the deployment's runner: no commit, but every deployment 20 minutes longer, and stopped whenever Jolpica does not answer.
- A pull request with the snapshots after each refresh: nothing reaches main unreviewed, but a pull request to merge every week for generated files.
