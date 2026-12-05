// Rebuilds every driver from Jolpica race results and standings: identity, figures, Current team, teams and drivers' standings
// Writes them to data/drivers.json, data/driver-standings.json and data/race-results.json, which the seeders load, and sends them to the API
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-figures.js
// With --snapshot, only writes them
const fs = require("fs");
const path = require("path");
const drivers = require("../data/drivers.json");
const teams = require("../data/teams.json");
const { fetchDriverStandings, fetchRaceResults, fetchRaces } = require("../utils/jolpica.js");
const { NATIONALITY_COUNTRIES, groupRacesByDriver, listRaceResultDrivers, findCurrentTeams, listDriverTeamNames, setAsideWithoutNationality } = require("../utils/drivers.js");
const { computeDriverFigures, readDriverCareer } = require("../utils/figures.js");
const { readDriverIdentity } = require("../utils/identity.js");
const { readRaceResults } = require("../utils/results.js");
const { buildDriverStandings, countPointsAtStake } = require("../utils/standings.js");
const { listTeamNames } = require("../utils/teams.js");
const { POINTS_AT_STAKE, RESOURCES_PATH } = require("../utils/constants.js");

const DRIVERS_PATH = path.join(__dirname, "../data/drivers.json");
const SNAPSHOT_PATH = path.join(__dirname, "../data/driver-standings.json");
const RESULTS_PATH = path.join(__dirname, "../data/race-results.json");

/**
 * Writes lists of each driver's entries, one entry per line to keep the file readable
 * @param {{ slug: string }[]} drivers - The drivers, each with their entries under the given key
 * @param {string} key - The key of the entries, e.g. "standings"
 * @returns {string} The file's content
 */
function writeByDriver(drivers, key) {
	const lines = drivers.map(({ slug, [key]: entries }) => {
		const entryLines = entries.map((entry) => `\t\t\t${JSON.stringify(entry)}`).join(",\n");

		return `\t{\n\t\t"slug": ${JSON.stringify(slug)},\n\t\t${JSON.stringify(key)}: [${entries.length ? `\n${entryLines}\n\t\t` : ""}]\n\t}`;
	});

	return `[\n${lines.join(",\n")}\n]\n`;
}

/**
 * Writes the drivers into data/drivers.json, their standings and Race results to their snapshots, one driver, season or Grand Prix per line
 * @param {object[]} builtDrivers - The drivers, with their figures, identity, Current team and teams
 * @param {object[]} builtStandings - The drivers' standings, as buildDriverStandings returns them
 * @param {object[]} builtResults - The drivers' Race results, each driver with their slug
 */
function writeSnapshot(builtDrivers, builtStandings, builtResults) {
	const driverLines = builtDrivers.map((driver) => `\t${JSON.stringify(driver)}`);

	fs.writeFileSync(DRIVERS_PATH, `[\n${driverLines.join(",\n")}\n]\n`);
	fs.writeFileSync(SNAPSHOT_PATH, writeByDriver(builtStandings, "standings"));
	fs.writeFileSync(RESULTS_PATH, writeByDriver(builtResults, "results"));
}

/**
 * Sends a refresh to the API
 * @param {string} route - The admin route, e.g. "/drivers"
 * @param {object} body - The body to send
 * @returns {Promise<object>} The data the API answered
 */
async function send(route, body) {
	const { API_URL, REFRESH_TOKEN } = process.env;
	const response = await fetch(`${API_URL}${RESOURCES_PATH.ENDPOINTS_ROOT}/admin${route}`, {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${REFRESH_TOKEN}`
		},
		body: JSON.stringify(body)
	});
	const { message, data } = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(`The API answered ${response.status} to ${route}: ${message || response.statusText}`);
	}

	return data;
}

/**
 * Lists the seasons a driver raced for a team Formulix does not follow, a sign of a constructor missing from its jolpicaIds
 * @param {object[]} builtStandings - The drivers' standings, as buildDriverStandings returns them
 * @returns {string[]} The driver, season and team of each
 */
function findUnfollowedTeams(builtStandings) {
	return builtStandings.flatMap(({ slug, standings }) => standings.flatMap(({ season, teams: seasonTeams }) => {
		return seasonTeams.filter((team) => team.slug === null).map(({ name }) => `${slug} ${season} (${name})`);
	}));
}

async function main() {
	const isSnapshot = process.argv.includes("--snapshot");

	if (!isSnapshot && (!process.env.API_URL || !process.env.REFRESH_TOKEN)) {
		throw new Error("API_URL and REFRESH_TOKEN are required");
	}

	// Every result at once: a page per driver would take more requests than Jolpica allows in an hour
	const races = await fetchRaceResults("/results/");

	// An empty answer would wipe the drivers out: better keep the current ones
	if (!races.length) {
		throw new Error("Jolpica answered without any race result");
	}

	const racesByDriver = groupRacesByDriver(races);
	const listedDrivers = listRaceResultDrivers({ racesByDriver, drivers });
	const seasons = [...new Set(races.map(({ season }) => season))].sort((a, b) => a - b);
	const standingsLists = (await Promise.all(seasons.map(fetchDriverStandings))).filter(Boolean);

	if (!standingsLists.length) {
		throw new Error("Jolpica answered without any drivers' standings");
	}

	// Only the latest season can still be running: its leader is champion once the Points at stake no longer cover their lead
	const lastList = standingsLists.at(-1);
	const calendar = await fetchRaces(lastList.season);
	const runningSeason = Number(lastList.round) < calendar.length ? Number(lastList.season) : null;
	const pointsAtStake = countPointsAtStake(calendar, Number(lastList.round), POINTS_AT_STAKE.DRIVER);
	const builtStandings = buildDriverStandings({ standingsLists, drivers: listedDrivers, teams, runningSeason, pointsAtStake });
	const champion = builtStandings.find(({ standings }) => standings.some(({ isClinched }) => isClinched));
	const standingsBySlug = new Map(builtStandings.map(({ slug, standings }) => [slug, standings]));
	const teamNames = listTeamNames(teams);
	const currentTeams = findCurrentTeams(races, teamNames);
	const builtDrivers = listedDrivers.map(({ jolpicaId, slug, firstName, lastName, country }) => {
		const driverRaces = racesByDriver.get(jolpicaId);
		const { podiums, grandPrixParticipation, worldChampionshipsTitle } = computeDriverFigures(driverRaces, standingsBySlug.get(slug));
		const currentTeam = currentTeams.get(jolpicaId) ?? null;

		return {
			firstName,
			lastName,
			slug,
			jolpicaId,
			country,
			worldChampionshipsTitle,
			podiums,
			grandPrixParticipation,
			...readDriverCareer(driverRaces, currentTeam !== null),
			currentTeam,
			teams: listDriverTeamNames(driverRaces, teamNames),
			...readDriverIdentity(driverRaces)
		};
	});

	const listedIds = new Set(listedDrivers.map(({ jolpicaId }) => jolpicaId));
	const knownIds = new Set(drivers.map(({ jolpicaId }) => jolpicaId));
	const withoutStart = drivers.filter(({ jolpicaId }) => !listedIds.has(jolpicaId));
	const withoutCountry = listedDrivers.filter(({ jolpicaId }) => !knownIds.has(jolpicaId)).flatMap(({ jolpicaId, slug }) => {
		const { nationality } = racesByDriver.get(jolpicaId).at(-1).Results[0].Driver;

		return !nationality || NATIONALITY_COUNTRIES[nationality] ? [] : [`${slug} (${nationality})`];
	});
	const unfollowedTeams = findUnfollowedTeams(builtStandings);
	// The API would turn the whole list down for one driver without a nationality: the others go without them
	const { drivers: keptDrivers, standings: keptStandings, withoutNationality } = setAsideWithoutNationality(builtDrivers, builtStandings);

	if (withoutStart.length) console.log(`⚠️  No GP start found, driver kept as is: ${withoutStart.map(({ slug }) => slug).join(", ")}`);
	if (withoutCountry.length) console.log(`⚠️  No country for the nationality of: ${withoutCountry.join(", ")}`);
	if (unfollowedTeams.length) console.log(`⚠️  Raced for a team Formulix does not follow: ${unfollowedTeams.join(", ")}`);
	if (withoutNationality.length) console.log(`⚠️  No nationality, left out until data/drivers.json gives their country: ${withoutNationality.join(", ")}`);

	const builtResults = keptDrivers.map(({ slug, jolpicaId }) => ({ slug, results: readRaceResults(racesByDriver.get(jolpicaId), teamNames) }));

	// The API keeps a driver without a GP start, such as a rookie written by hand before their first Grand Prix: so does the snapshot
	writeSnapshot([...keptDrivers, ...withoutStart], keptStandings, builtResults);

	if (isSnapshot) {
		console.log(`✅ ${keptDrivers.length} driver(s) written to ${path.relative(process.cwd(), DRIVERS_PATH)} and ${path.relative(process.cwd(), SNAPSHOT_PATH)}`);
		return;
	}

	const driversData = await send("/drivers", { drivers: keptDrivers });

	// A part of the career is an object or a list, shown as the JSON it is sent as
	const show = (value) => (typeof value === "object" && value !== null ? JSON.stringify(value) : value);

	for (const { slug, changes } of driversData.updated) {
		const details = Object.entries(changes).map(([field, [before, after]]) => `${field} ${show(before)} → ${show(after)}`);
		console.log(`✏️  ${slug}: ${details.join(", ")}`);
	}

	if (driversData.created.length) console.log(`🆕 ${driversData.created.join(", ")}`);
	if (driversData.unknownTeams.length) console.log(`⚠️  Teams unknown to the API: ${driversData.unknownTeams.join(", ")}`);

	const [teamsBefore, teamsAfter] = driversData.teams;

	console.log(`✅ ${driversData.created.length} driver(s) created, ${driversData.updated.length} updated, ${driversData.unchanged} unchanged; ${teamsAfter} driver's team(s), before ${teamsBefore}`);

	const { standings: [before, after], unknown } = await send("/driver-standings", { drivers: keptStandings });

	if (unknown.length) console.log(`⚠️  Unknown to the API: ${unknown.join(", ")}`);

	console.log(`✅ ${after} drivers' standing(s), before ${before}; ${runningSeason ? `${runningSeason} still running, ${pointsAtStake} point(s) at stake${champion ? `, won by ${champion.slug}` : ""}` : `${lastList.season} over`}`);

	const { results: [resultsBefore, resultsAfter], unknown: withoutResults } = await send("/race-results", { drivers: builtResults });

	if (withoutResults.length) console.log(`⚠️  Race results of drivers unknown to the API: ${withoutResults.join(", ")}`);

	console.log(`✅ ${resultsAfter} race result(s), before ${resultsBefore}`);

	// Left out silently, a driver would be missing from Formulix unnoticed: the refresh fails once the others are sent
	if (withoutNationality.length) {
		throw new Error(`${withoutNationality.length} driver(s) left out without a nationality: ${withoutNationality.join(", ")}`);
	}
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
