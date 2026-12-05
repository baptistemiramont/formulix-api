// Rebuilds each team's constructors' standings, season by season, from Jolpica, writes them to data/constructors-standings.json, which the seeders load, and sends them to the API
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-constructors-standings.js
// With --snapshot, only writes them
const fs = require("fs");
const path = require("path");
const teams = require("../data/teams.json");
const { fetchConstructorStandings, fetchLatestSeason, fetchRaces } = require("../utils/jolpica.js");
const { FIRST_SEASON, buildConstructorsStandings, countPointsAtStake } = require("../utils/standings.js");
const { POINTS_AT_STAKE, RESOURCES_PATH } = require("../utils/constants.js");

const SNAPSHOT_PATH = path.join(__dirname, "../data/constructors-standings.json");

/**
 * Writes the standings to the snapshot, one season per line to keep the file readable
 * @param {object[]} builtTeams - The teams, as buildConstructorsStandings returns them
 */
function writeSnapshot(builtTeams) {
	const lines = builtTeams.map(({ slug, standings }) => {
		const standingsLines = standings.map((standing) => `\t\t\t${JSON.stringify(standing)}`).join(",\n");

		return `\t{\n\t\t"slug": ${JSON.stringify(slug)},\n\t\t"standings": [${standings.length ? `\n${standingsLines}\n\t\t` : ""}]\n\t}`;
	});

	fs.writeFileSync(SNAPSHOT_PATH, `[\n${lines.join(",\n")}\n]\n`);
}

/**
 * Sends the standings to the API, which replaces the ones it holds
 * @param {object[]} builtTeams - The teams, as buildConstructorsStandings returns them
 * @returns {Promise<{ standings: number[], titles: object[], unknown: string[] }>} The counts before and after, and the titles that changed
 */
async function sendStandings(builtTeams) {
	const { API_URL, REFRESH_TOKEN } = process.env;
	const response = await fetch(`${API_URL}${RESOURCES_PATH.ENDPOINTS_ROOT}/admin/constructors-standings`, {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${REFRESH_TOKEN}`
		},
		body: JSON.stringify({ teams: builtTeams })
	});
	const { message, data } = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(`The API answered ${response.status}: ${message || response.statusText}`);
	}

	return data;
}

/**
 * Lists the seasons a team raced without a standing, a sign of a constructor missing from its jolpicaIds
 * @param {object} team - The team, as data/teams.json holds it
 * @param {object[]} standings - The team's standings
 * @param {number} lastSeason - The last season with standings
 * @returns {number[]} The seasons without a standing
 */
function findSeasonsWithoutStanding({ yearOfStart, yearOfEnd }, standings, lastSeason) {
	const seasons = new Set(standings.map(({ season }) => season));
	const missing = [];

	for (let season = Math.max(yearOfStart, FIRST_SEASON); season <= Math.min(yearOfEnd ?? lastSeason, lastSeason); season++) {
		if (!seasons.has(season)) missing.push(season);
	}

	return missing;
}

async function main() {
	const isSnapshot = process.argv.includes("--snapshot");

	// Checked first: a refresh that cannot send would still rewrite the snapshot
	if (!isSnapshot && (!process.env.API_URL || !process.env.REFRESH_TOKEN)) {
		throw new Error("API_URL and REFRESH_TOKEN are required");
	}
	const latestSeason = Number(await fetchLatestSeason());
	const seasons = Array.from({ length: latestSeason - FIRST_SEASON + 1 }, (_, index) => String(FIRST_SEASON + index));
	const standingsLists = (await Promise.all(seasons.map(fetchConstructorStandings))).filter(Boolean);

	// An empty answer would wipe the standings out: better keep the current ones
	if (!standingsLists.length) {
		throw new Error("Jolpica answered without any standings");
	}

	const lastList = standingsLists.at(-1);
	const lastSeason = Number(lastList.season);
	const calendar = await fetchRaces(lastList.season);
	const runningSeason = Number(lastList.round) < calendar.length ? lastSeason : null;
	const pointsAtStake = countPointsAtStake(calendar, Number(lastList.round), POINTS_AT_STAKE.TEAM);
	const builtTeams = buildConstructorsStandings({ standingsLists, teams, runningSeason, pointsAtStake });
	const champion = builtTeams.find(({ standings }) => standings.some(({ isClinched }) => isClinched));

	// A team of the past keeps the gaps of its history, the seasons it sat out: only the grid's tell of a constructor missing from its jolpicaIds
	for (const team of teams.filter(({ yearOfEnd }) => yearOfEnd === null)) {
		const { standings } = builtTeams.find(({ slug }) => slug === team.slug);
		const missing = findSeasonsWithoutStanding(team, standings, lastSeason);

		if (missing.length) console.log(`⚠️  No standing for ${team.slug} in ${missing.join(", ")}`);
	}

	// Written at each refresh: a deployment seeds the snapshot, and starts from this refresh
	writeSnapshot(builtTeams);

	if (isSnapshot) {
		console.log(`✅ ${builtTeams.length} team(s) written to ${path.relative(process.cwd(), SNAPSHOT_PATH)}`);
		return;
	}

	const { standings: [before, after], titles, unknown } = await sendStandings(builtTeams);

	for (const { slug, constructorsTitles: [titlesBefore, titlesAfter] } of titles) {
		console.log(`✏️  ${slug}: constructors' titles ${titlesBefore} → ${titlesAfter}`);
	}

	if (unknown.length) console.log(`⚠️  Unknown to the API: ${unknown.join(", ")}`);

	console.log(`✅ ${after} standing(s), before ${before}; ${runningSeason ? `${runningSeason} still running, ${pointsAtStake} point(s) at stake${champion ? `, won by ${champion.slug}` : ""}` : `${lastSeason} over`}`);
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
