// Rebuilds every driver's and team's Standings after a round from Jolpica, writes them to data/driver-round-standings.json and data/constructors-round-standings.json, which the seeders load, and sends them to the API
// Every round since 1950 takes hours within the Jolpica rate limit: the snapshot holds them, a refresh only fetches the rounds from its last one on
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-round-standings.js
// With --snapshot, fetches every round since 1950 and only writes them
const fs = require("fs");
const path = require("path");
const drivers = require("../data/drivers.json");
const teams = require("../data/teams.json");
const { addNewDrivers } = require("../utils/drivers.js");
const { fetchConstructorStandingsAfterRound, fetchDriverStandings, fetchDriverStandingsAfterRound, fetchLatestSeason, keepToHourlyLimit } = require("../utils/jolpica.js");
const { FIRST_SEASON, buildDriverRoundStandings, buildTeamRoundStandings, findLastRound, mergeRoundStandings } = require("../utils/standings.js");
const { RESOURCES_PATH } = require("../utils/constants.js");

const DRIVERS_SNAPSHOT_PATH = path.join(__dirname, "../data/driver-round-standings.json");
const TEAMS_SNAPSHOT_PATH = path.join(__dirname, "../data/constructors-round-standings.json");

// The first round of the world championship, where a snapshot starts
const FIRST_ROUND = { season: 1950, round: 1 };

/**
 * Reads a snapshot, empty before the first one is written
 * @param {string} snapshotPath - The snapshot's path
 * @returns {{ slug: string, standings: object[] }[]} The drivers or teams, with their Standings after a round
 */
function readSnapshot(snapshotPath) {
	return fs.existsSync(snapshotPath) ? JSON.parse(fs.readFileSync(snapshotPath, "utf8")) : [];
}

/**
 * Writes drivers or teams to their snapshot, one round per line to keep the file readable
 * @param {string} snapshotPath - The snapshot's path
 * @param {{ slug: string, standings: object[] }[]} items - The drivers or teams, with their Standings after a round
 */
function writeSnapshot(snapshotPath, items) {
	const lines = items.map(({ slug, standings }) => {
		const standingsLines = standings.map((standing) => `\t\t\t${JSON.stringify(standing)}`).join(",\n");

		return `\t{\n\t\t"slug": ${JSON.stringify(slug)},\n\t\t"standings": [${standings.length ? `\n${standingsLines}\n\t\t` : ""}]\n\t}`;
	});

	fs.writeFileSync(snapshotPath, `[\n${lines.join(",\n")}\n]\n`);
}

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

/**
 * Sends Standings after a round to the API, which replaces the ones it holds for the same rounds
 * @param {{ slug: string, standings: object[] }[]} builtDrivers - The drivers, with their Standings after a round
 * @param {{ slug: string, standings: object[] }[]} builtTeams - The teams, with their Standings after a round
 * @returns {Promise<{ drivers: number[], teams: number[], unknown: string[] }>} The counts before and after, and the slugs the API does not know
 */
async function sendRoundStandings(builtDrivers, builtTeams) {
	const { API_URL, REFRESH_TOKEN } = process.env;
	const response = await fetch(`${API_URL}${RESOURCES_PATH.ENDPOINTS_ROOT}/admin/round-standings`, {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${REFRESH_TOKEN}`
		},
		body: JSON.stringify({ drivers: builtDrivers, teams: builtTeams })
	});
	const { message, data } = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(`The API answered ${response.status}: ${message || response.statusText}`);
	}

	return data;
}

async function main() {
	const isSnapshot = process.argv.includes("--snapshot");

	if (!isSnapshot && (!process.env.API_URL || !process.env.REFRESH_TOKEN)) {
		throw new Error("API_URL and REFRESH_TOKEN are required");
	}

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

	// A refresh adds its rounds to the snapshot: a deployment seeds them, and starts from this refresh
	writeSnapshot(DRIVERS_SNAPSHOT_PATH, isSnapshot ? builtDrivers : mergeRoundStandings(readSnapshot(DRIVERS_SNAPSHOT_PATH), builtDrivers, lastSnapshotRound));
	writeSnapshot(TEAMS_SNAPSHOT_PATH, isSnapshot ? builtTeams : mergeRoundStandings(readSnapshot(TEAMS_SNAPSHOT_PATH), builtTeams, lastSnapshotRound));

	if (isSnapshot) {
		console.log(`✅ ${driverLists.length} round(s) written to ${path.relative(process.cwd(), DRIVERS_SNAPSHOT_PATH)} and ${path.relative(process.cwd(), TEAMS_SNAPSHOT_PATH)}`);
		return;
	}

	const { drivers: [driversBefore, driversAfter], teams: [teamsBefore, teamsAfter], unknown } = await sendRoundStandings(builtDrivers, builtTeams);
	const { season, round } = findLastRound(builtDrivers);

	if (unknown.length) console.log(`⚠️  Unknown to the API: ${unknown.join(", ")}`);

	console.log(`✅ ${driversAfter} drivers' and ${teamsAfter} constructors' standing(s) after a round, before ${driversBefore} and ${teamsBefore}; up to round ${round} of ${season}`);
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
