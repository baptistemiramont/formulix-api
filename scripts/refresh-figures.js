// Recomputes the drivers' figures, identity and drivers' standings from Jolpica race results and standings, and sends them to the API
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-figures.js
// With --snapshot, writes them to data/drivers.json and data/driver-standings.json instead, which the seeders load
const fs = require("fs");
const path = require("path");
const drivers = require("../data/drivers.json");
const teams = require("../data/teams.json");
const { fetchDriverRaces, fetchDriverStandings, fetchRacesCount } = require("../utils/jolpica.js");
const { computeDriverFigures } = require("../utils/figures.js");
const { readDriverIdentity } = require("../utils/identity.js");
const { buildDriverStandings } = require("../utils/standings.js");
const { RESOURCES_PATH } = require("../utils/constants.js");

const DRIVERS_PATH = path.join(__dirname, "../data/drivers.json");
const SNAPSHOT_PATH = path.join(__dirname, "../data/driver-standings.json");

/**
 * Writes the figures and identity into data/drivers.json, and the standings to their snapshot, one season per line
 * @param {object[]} figures - The figures and identity of each driver, with their slug
 * @param {object[]} builtDrivers - The drivers, as buildDriverStandings returns them
 */
function writeSnapshot(figures, builtDrivers) {
	const figuresBySlug = new Map(figures.map(({ slug, ...fields }) => [slug, fields]));
	const updatedDrivers = drivers.map((driver) => ({ ...driver, ...figuresBySlug.get(driver.slug) }));
	const lines = builtDrivers.map(({ slug, standings }) => {
		const standingsLines = standings.map((standing) => `\t\t\t${JSON.stringify(standing)}`).join(",\n");

		return `\t{\n\t\t"slug": ${JSON.stringify(slug)},\n\t\t"standings": [${standings.length ? `\n${standingsLines}\n\t\t` : ""}]\n\t}`;
	});

	fs.writeFileSync(DRIVERS_PATH, JSON.stringify(updatedDrivers, null, "\t"));
	fs.writeFileSync(SNAPSHOT_PATH, `[\n${lines.join(",\n")}\n]\n`);
}

/**
 * Sends a refresh to the API
 * @param {string} route - The admin route, e.g. "/figures"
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
 * @param {object[]} builtDrivers - The drivers, as buildDriverStandings returns them
 * @returns {string[]} The driver, season and team of each
 */
function findUnfollowedTeams(builtDrivers) {
	return builtDrivers.flatMap(({ slug, standings }) => standings.flatMap(({ season, teams: seasonTeams }) => {
		return seasonTeams.filter((team) => team.slug === null).map(({ name }) => `${slug} ${season} (${name})`);
	}));
}

async function main() {
	const isSnapshot = process.argv.includes("--snapshot");

	if (!isSnapshot && (!process.env.API_URL || !process.env.REFRESH_TOKEN)) {
		throw new Error("API_URL and REFRESH_TOKEN are required");
	}

	const trackedDrivers = drivers.filter(({ jolpicaId }) => jolpicaId);
	const racesByDriver = new Map(await Promise.all(trackedDrivers.map(async ({ slug, jolpicaId }) => {
		return [slug, await fetchDriverRaces(jolpicaId)];
	})));

	// An empty answer would wipe the figures out: better keep the current ones
	const driversWithRaces = trackedDrivers.filter(({ slug }) => racesByDriver.get(slug).length);
	const seasons = [...new Set([...racesByDriver.values()].flat().map((race) => race.season))].sort((a, b) => a - b);
	const standingsLists = (await Promise.all(seasons.map(fetchDriverStandings))).filter(Boolean);

	if (!standingsLists.length) {
		throw new Error("Jolpica answered without any drivers' standings");
	}

	// Only the latest season can still be running: its leader is not a champion yet
	const lastList = standingsLists.at(-1);
	const runningSeason = Number(lastList.round) < await fetchRacesCount(lastList.season) ? Number(lastList.season) : null;
	const builtDrivers = buildDriverStandings({ standingsLists, drivers: driversWithRaces, teams, runningSeason });
	const standingsBySlug = new Map(builtDrivers.map(({ slug, standings }) => [slug, standings]));

	const figures = driversWithRaces.map(({ slug }) => ({
		slug,
		...computeDriverFigures(racesByDriver.get(slug), standingsBySlug.get(slug)),
		...readDriverIdentity(racesByDriver.get(slug))
	}));

	const withoutRaces = trackedDrivers.filter((driver) => !driversWithRaces.includes(driver)).map(({ slug }) => slug);
	const unfollowedTeams = findUnfollowedTeams(builtDrivers);

	if (withoutRaces.length) console.log(`⚠️  No race found, figures kept: ${withoutRaces.join(", ")}`);
	if (unfollowedTeams.length) console.log(`⚠️  Raced for a team Formulix does not follow: ${unfollowedTeams.join(", ")}`);

	if (isSnapshot) {
		writeSnapshot(figures, builtDrivers);
		console.log(`✅ ${figures.length} driver(s) written to ${path.relative(process.cwd(), DRIVERS_PATH)} and ${path.relative(process.cwd(), SNAPSHOT_PATH)}`);
		return;
	}

	const figuresData = await send("/figures", { figures });

	for (const { slug, changes } of figuresData.updated) {
		const details = Object.entries(changes).map(([field, [before, after]]) => `${field} ${before} → ${after}`);
		console.log(`✏️  ${slug}: ${details.join(", ")}`);
	}

	if (figuresData.unknown.length) console.log(`⚠️  Unknown to the API: ${figuresData.unknown.join(", ")}`);

	console.log(`✅ ${figuresData.updated.length} driver(s) updated, ${figuresData.unchanged.length} unchanged`);

	const { standings: [before, after], unknown } = await send("/driver-standings", { drivers: builtDrivers });

	if (unknown.length) console.log(`⚠️  Unknown to the API: ${unknown.join(", ")}`);

	console.log(`✅ ${after} drivers' standing(s), before ${before}; ${runningSeason ? `${runningSeason} still running` : `${lastList.season} over`}`);
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
