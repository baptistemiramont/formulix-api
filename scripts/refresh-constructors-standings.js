// Rebuilds each team's constructors' standings, season by season, from Jolpica, writes them to data/constructors-standings.json, which the seeders load, and sends them to the API
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-constructors-standings.js
// With --snapshot, only writes them
const path = require("path");
const teams = require("../data/teams.json");
const { fetchConstructorStandings, fetchLatestSeason, fetchRaces } = require("../utils/jolpica.js");
const { FIRST_SEASON, buildConstructorsStandings, countPointsAtStake } = require("../utils/standings.js");
const { runRefresh, sendRefresh } = require("../utils/admin.js");
const { POINTS_AT_STAKE } = require("../utils/constants.js");
const { writeSnapshot } = require("../utils/snapshots.js");

const SNAPSHOT_PATH = path.join(__dirname, "../data/constructors-standings.json");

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

async function main({ isSnapshot }) {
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

	// Written at each refresh, one season per line: a deployment seeds the snapshot, and starts from this refresh
	writeSnapshot(SNAPSHOT_PATH, builtTeams, "standings");

	if (isSnapshot) {
		console.log(`✅ ${builtTeams.length} team(s) written to ${path.relative(process.cwd(), SNAPSHOT_PATH)}`);
		return;
	}

	const { standings: [before, after], titles, unknown } = await sendRefresh("/constructors-standings", { teams: builtTeams });

	for (const { slug, constructorsTitles: [titlesBefore, titlesAfter] } of titles) {
		console.log(`✏️  ${slug}: constructors' titles ${titlesBefore} → ${titlesAfter}`);
	}

	if (unknown.length) console.log(`⚠️  Unknown to the API: ${unknown.join(", ")}`);

	console.log(`✅ ${after} standing(s), before ${before}; ${runningSeason ? `${runningSeason} still running, ${pointsAtStake} point(s) at stake${champion ? `, won by ${champion.slug}` : ""}` : `${lastSeason} over`}`);
}

runRefresh(main);
