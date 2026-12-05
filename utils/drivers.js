const { CAREER_FIELDS, FIGURE_FIELDS, isValidDriverCareer, isValidDriverFigures } = require("./figures.js");
const { IDENTITY_FIELDS, isValidDriverIdentity } = require("./identity.js");
const { isGrandPrixStart, readResult } = require("./results.js");
const { findConstructorTeam, findTeamName } = require("./teams.js");

// The countries of the nationalities Jolpica gives, named as data/drivers.json names them
const NATIONALITY_COUNTRIES = {
	"American": "United States of America",
	"Argentine": "Argentina",
	"Australian": "Australia",
	"Austrian": "Austria",
	"Belgian": "Belgium",
	"Brazilian": "Brazil",
	"British": "United Kingdom",
	"Canadian": "Canada",
	"Chilean": "Chile",
	"Chinese": "China",
	"Colombian": "Colombia",
	"Czech": "Czech Republic",
	"Danish": "Denmark",
	"Dutch": "Netherlands",
	"East German": "East Germany",
	"Finnish": "Finland",
	"French": "France",
	"German": "Germany",
	"Hungarian": "Hungary",
	"Indian": "India",
	"Indonesian": "Indonesia",
	"Irish": "Ireland",
	"Italian": "Italy",
	"Japanese": "Japan",
	"Liechtensteiner": "Liechtenstein",
	"Malaysian": "Malaysia",
	"Mexican": "Mexico",
	"Monegasque": "Monaco",
	"New Zealander": "New Zealand",
	"Polish": "Poland",
	"Portuguese": "Portugal",
	"Rhodesian": "Rhodesia",
	"Russian": "Russia",
	"South African": "South Africa",
	"Spanish": "Spain",
	"Swedish": "Sweden",
	"Swiss": "Switzerland",
	"Thai": "Thailand",
	"Uruguayan": "Uruguay",
	"Venezuelan": "Venezuela"
};

// Letters that no accent removal brings back to the latin alphabet
const PLAIN_LETTERS = { "ø": "o", "æ": "ae", "ß": "ss", "ł": "l" };

// What the refresh sends of each driver, on top of their figures and identity
const CATALOGUE_FIELDS = ["firstName", "lastName", "nationality"];

/**
 * Turns a driver's name into a slug
 * @param {string} name - The driver's name, e.g. "Jérôme d'Ambrosio"
 * @returns {string} The slug, e.g. "jerome-dambrosio"
 */
function toDriverSlug(name) {
	return name
		.toLowerCase()
		.replace(/[øæßł]/g, (letter) => PLAIN_LETTERS[letter])
		.normalize("NFKD")
		.replace(/[̀-ͯ'’]/g, "")
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");
}

/**
 * Splits race results into each driver's races, as Jolpica returns the races of a single driver
 * A driver who shared several cars in a race of the 1950s keeps the race once, with each of their results
 * @param {object[]} races - The races, each with all its results
 * @returns {Map<string, object[]>} Each driver's races in season order, by Jolpica id
 */
function groupRacesByDriver(races) {
	const racesByDriver = new Map();
	const sortedRaces = [...races].sort((a, b) => a.season - b.season || a.round - b.round);

	for (const { Results, ...race } of sortedRaces) {
		const resultsByDriver = new Map();

		for (const result of Results) {
			resultsByDriver.set(result.Driver.driverId, [...(resultsByDriver.get(result.Driver.driverId) ?? []), result]);
		}

		for (const [driverId, results] of resultsByDriver) {
			if (!racesByDriver.has(driverId)) racesByDriver.set(driverId, []);

			racesByDriver.get(driverId).push({ ...race, Results: results });
		}
	}

	return racesByDriver;
}

/**
 * Tells whether a race result is a GP start
 * @param {object} result - The result, as Jolpica returns it
 * @returns {boolean} Whether the driver started the Grand Prix in that car
 */
function isStartedResult(result) {
	return isGrandPrixStart(readResult(result));
}

/**
 * Tells whether a driver started a race, in any of the cars they shared
 * @param {object} race - The race, with the driver's results only
 * @returns {boolean} Whether one of the results is a GP start
 */
function isStartedRace(race) {
	return race.Results.some(isStartedResult);
}

/**
 * Gives a driver data/drivers.json does not list the slug of their name, with their year of birth when it is taken
 * @param {{ driverId: string, givenName: string, familyName: string, dateOfBirth?: string }} driver - The driver, as Jolpica returns them
 * @param {Set<string>} takenSlugs - The slugs other drivers hold
 * @returns {string} The slug
 */
function toNewDriverSlug({ driverId, givenName, familyName, dateOfBirth }, takenSlugs) {
	const slug = toDriverSlug(`${givenName} ${familyName}`);

	return takenSlugs.has(slug) ? `${slug}-${dateOfBirth?.slice(0, 4) ?? toDriverSlug(driverId)}` : slug;
}

/**
 * Adds to the drivers data/drivers.json lists the ones it does not list yet, rookies since it was written, each with the slug the drivers' refresh gives them
 * @param {object[]} drivers - The drivers, as data/drivers.json holds them
 * @param {object[]} jolpicaDrivers - Drivers as Jolpica returns them, each as often as it comes
 * @returns {{ jolpicaId: string, slug: string }[]} The drivers of data/drivers.json, then the new ones
 */
function addNewDrivers(drivers, jolpicaDrivers) {
	const knownIds = new Set(drivers.map(({ jolpicaId }) => jolpicaId));
	const takenSlugs = new Set(drivers.map(({ slug }) => slug));
	const newDrivers = [];

	for (const jolpicaDriver of jolpicaDrivers) {
		if (knownIds.has(jolpicaDriver.driverId)) continue;

		const slug = toNewDriverSlug(jolpicaDriver, takenSlugs);

		knownIds.add(jolpicaDriver.driverId);
		takenSlugs.add(slug);
		newDrivers.push({ jolpicaId: jolpicaDriver.driverId, slug });
	}

	return [...drivers, ...newDrivers];
}

/**
 * Lists the drivers of race results with their name, slug and Nationality: a driver has at least one GP start
 * A driver data/drivers.json lists keeps the name, slug and Nationality written there, another takes them from Jolpica
 * A slug already taken gets the driver's year of birth
 * @param {object} sources - The data to build from
 * @param {Map<string, object[]>} sources.racesByDriver - Each driver's races, from groupRacesByDriver
 * @param {object[]} sources.drivers - The drivers, as data/drivers.json holds them
 * @returns {{ jolpicaId: string, slug: string, firstName: string, lastName: string, nationality: string|null }[]} The drivers, in the order of their first GP start
 */
function listRaceResultDrivers({ racesByDriver, drivers }) {
	const knownDrivers = new Map(drivers.filter(({ jolpicaId }) => jolpicaId).map((driver) => [driver.jolpicaId, driver]));
	const takenSlugs = new Set(drivers.map(({ slug }) => slug));
	const starters = [...racesByDriver]
		.map(([jolpicaId, races]) => ({ jolpicaId, races, firstStart: races.find(isStartedRace) }))
		.filter(({ firstStart }) => firstStart)
		.sort((a, b) => a.firstStart.season - b.firstStart.season || a.firstStart.round - b.firstStart.round || a.jolpicaId.localeCompare(b.jolpicaId));

	return starters.map(({ jolpicaId, races }) => {
		const knownDriver = knownDrivers.get(jolpicaId);

		if (knownDriver) {
			const { slug, firstName, lastName, nationality } = knownDriver;

			return { jolpicaId, slug, firstName, lastName, nationality };
		}

		const { givenName, familyName, nationality } = races.at(-1).Results[0].Driver;
		const slug = toNewDriverSlug(races.at(-1).Results[0].Driver, takenSlugs);

		takenSlugs.add(slug);

		return {
			jolpicaId,
			slug,
			firstName: givenName,
			lastName: familyName,
			nationality: NATIONALITY_COUNTRIES[nationality] ?? nationality ?? null
		};
	});
}

/**
 * Finds each driver's Current team: the one they raced for at the latest Grand Prix
 * @param {object[]} races - The races, each with all its results
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @returns {Map<string, string>} The slug of each driver's Current team, by Jolpica id, for those who started the latest Grand Prix
 */
function findCurrentTeams(races, teamNames) {
	const latestRace = races.reduce((latest, race) => {
		return !latest || Number(race.season) > Number(latest.season) ||
			(race.season === latest.season && Number(race.round) > Number(latest.round)) ? race : latest;
	}, null);
	const currentTeams = new Map();

	for (const result of latestRace?.Results ?? []) {
		const { slug } = findConstructorTeam(teamNames, result.Constructor, Number(latestRace.season));

		if (slug && isStartedResult(result)) currentTeams.set(result.Driver.driverId, slug);
	}

	return currentTeams;
}

/**
 * Lists the names of the teams a driver started a Grand Prix for, in the order they first raced under them
 * @param {object[]} races - The driver's races, from groupRacesByDriver
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @returns {string[]} The slugs of the names
 */
function listDriverTeamNames(races, teamNames) {
	const slugs = races.flatMap((race) => race.Results.filter(isStartedResult).map((result) => {
		return findTeamName(teamNames, result.Constructor, Number(race.season))?.slug;
	}));

	return [...new Set(slugs.filter(Boolean))];
}

/**
 * Checks a driver as sent for a drivers refresh
 * @param {object} entry - The driver, with their figures, identity, Current team and Team names
 * @returns {boolean} Whether every field is well formed
 */
function isValidDriver(entry) {
	return isValidDriverFigures(entry) && isValidDriverCareer(entry) && isValidDriverIdentity(entry) &&
		CATALOGUE_FIELDS.every((field) => typeof entry[field] === "string" && entry[field] !== "") &&
		(entry.currentTeam === null || (typeof entry.currentTeam === "string" && entry.currentTeam !== "")) &&
		Array.isArray(entry.teamNames) && entry.teamNames.every((slug) => typeof slug === "string" && slug !== "");
}

/**
 * Sets aside the drivers without a nationality, which the API turns down, along with their standings, which the seeders could not tie to them
 * @param {object[]} builtDrivers - The drivers, as the drivers' refresh builds them
 * @param {object[]} builtStandings - The drivers' standings, as buildDriverStandings returns them
 * @returns {{ drivers: object[], standings: object[], withoutNationality: string[] }} The drivers and standings kept, and the slugs set aside
 */
function setAsideWithoutNationality(builtDrivers, builtStandings) {
	const withoutNationality = builtDrivers.filter(({ nationality }) => typeof nationality !== "string" || nationality === "").map(({ slug }) => slug);
	const setAside = new Set(withoutNationality);

	return {
		drivers: builtDrivers.filter(({ slug }) => !setAside.has(slug)),
		standings: builtStandings.filter(({ slug }) => !setAside.has(slug)),
		withoutNationality
	};
}

module.exports = {
	NATIONALITY_COUNTRIES,
	REFRESHED_FIELDS: [...CATALOGUE_FIELDS, ...FIGURE_FIELDS, ...CAREER_FIELDS, ...IDENTITY_FIELDS],
	toDriverSlug,
	groupRacesByDriver,
	listRaceResultDrivers,
	addNewDrivers,
	findCurrentTeams,
	listDriverTeamNames,
	isValidDriver,
	setAsideWithoutNationality
};
