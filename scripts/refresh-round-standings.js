// Rebuilds every driver's and team's Standings after a round from Jolpica, writes them to data/driver-round-standings.json and data/constructors-round-standings.json, which the seeders load, and sends them to the API
// Every round since 1950 takes hours within the Jolpica rate limit: the snapshot holds them, a refresh only fetches the rounds from its last one on
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-round-standings.js
// With --snapshot, fetches every round since 1950 and only writes them
const path = require("path");
const drivers = require("../data/drivers.json");
const teams = require("../data/teams.json");
const { addNewDrivers } = require("../utils/drivers.js");
const { fetchConstructorStandingsAfterRound, fetchDriverStandings, fetchDriverStandingsAfterRound, fetchLatestSeason, keepToHourlyLimit } = require("../utils/jolpica.js");
const { FIRST_SEASON, buildDriverRoundStandings, buildTeamRoundStandings, findLastRound, mergeRoundStandings } = require("../utils/standings.js");
const { runRefresh, sendRefresh } = require("../utils/admin.js");
const { readSnapshot, writeSnapshot } = require("../utils/snapshots.js");

const DRIVERS_SNAPSHOT_PATH = path.join(__dirname, "../data/driver-round-standings.json");
const TEAMS_SNAPSHOT_PATH = path.join(__dirname, "../data/constructors-round-standings.json");

// The first round of the world championship, where a snapshot starts
const FIRST_ROUND = { season: 1950, round: 1 };

/**
 * Lists the rounds from one to another, both included
 * @param {number} first - The first round
 * @param {number} last - The last round
 * @returns {number[]} The rounds, empty when the last one comes before the first
 */
function listRounds(first, last) {
	return Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index);
}

/**
 * Fetches the drivers' and constructors' standings after each round raced, from a round on
 * @param {{ season: number, round: number }} from - The first round to fetch
 * @returns {Promise<{ driverLists: object[], constructorLists: object[] }>} The standings after each round, as Jolpica returns them
 */
async function fetchRoundStandings(from) {
	const latestSeason = Number(await fetchLatestSeason());
	const driverLists = [];
	const constructorLists = [];

	for (let season = from.season; season <= latestSeason; season++) {
		// The season's latest standings tell its latest round raced, and stand after it
		const latest = await fetchDriverStandings(String(season));

		if (!latest) continue;

		const lastRound = Number(latest.round);
		const rounds = listRounds(season === from.season ? from.round : 1, lastRound);
		const [seasonDriverLists, seasonConstructorLists] = await Promise.all([
			Promise.all(rounds.map((round) => round === lastRound ? latest : fetchDriverStandingsAfterRound(season, round))),
			season >= FIRST_SEASON ? Promise.all(rounds.map((round) => fetchConstructorStandingsAfterRound(season, round))) : []
		]);

		driverLists.push(...seasonDriverLists.filter(Boolean));
		constructorLists.push(...seasonConstructorLists.filter(Boolean));
		console.log(`⏳ ${season}: ${rounds.length} round(s) up to round ${lastRound}`);
	}

	return { driverLists, constructorLists };
}

async function main({ isSnapshot }) {
	// The snapshot's last round is fetched again: a penalty given after the race may still change it
	const lastSnapshotRound = findLastRound(readSnapshot(DRIVERS_SNAPSHOT_PATH));

	if (!isSnapshot && !lastSnapshotRound) {
		throw new Error("No snapshot to start from: run the script with --snapshot first");
	}

	// Every round since 1950 takes some 2300 requests: some 5 hours at Jolpica's hourly pace
	if (isSnapshot) keepToHourlyLimit();

	const { driverLists, constructorLists } = await fetchRoundStandings(isSnapshot ? FIRST_ROUND : lastSnapshotRound);

	// An empty answer would wipe the standings out: better keep the current ones
	if (!driverLists.length) {
		throw new Error("Jolpica answered without any drivers' standings");
	}

	const jolpicaDrivers = driverLists.flatMap(({ DriverStandings }) => DriverStandings.map(({ Driver }) => Driver));
	const builtDrivers = buildDriverRoundStandings({ standingsLists: driverLists, drivers: addNewDrivers(drivers, jolpicaDrivers) });
	const builtTeams = buildTeamRoundStandings({ standingsLists: constructorLists, teams }).filter(({ standings }) => standings.length);

	// A refresh adds its rounds to the snapshot, one round per line: a deployment seeds them, and starts from this refresh
	const writeRounds = (snapshotPath, built) => {
		writeSnapshot(snapshotPath, isSnapshot ? built : mergeRoundStandings(readSnapshot(snapshotPath), built, lastSnapshotRound), "standings");
	};

	writeRounds(DRIVERS_SNAPSHOT_PATH, builtDrivers);
	writeRounds(TEAMS_SNAPSHOT_PATH, builtTeams);

	if (isSnapshot) {
		console.log(`✅ ${driverLists.length} round(s) written to ${path.relative(process.cwd(), DRIVERS_SNAPSHOT_PATH)} and ${path.relative(process.cwd(), TEAMS_SNAPSHOT_PATH)}`);
		return;
	}

	const { drivers: [driversBefore, driversAfter], teams: [teamsBefore, teamsAfter], unknown } = await sendRefresh("/round-standings", { drivers: builtDrivers, teams: builtTeams });
	const { season, round } = findLastRound(builtDrivers);

	if (unknown.length) console.log(`⚠️  Unknown to the API: ${unknown.join(", ")}`);

	console.log(`✅ ${driversAfter} drivers' and ${teamsAfter} constructors' standing(s) after a round, before ${driversBefore} and ${teamsBefore}; up to round ${round} of ${season}`);
}

runRefresh(main);
