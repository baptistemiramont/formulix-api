// ISO 3166-1 codes of the countries as Jolpica names them, for the app to show their flag
const COUNTRY_CODES = {
	"Argentina": "ar",
	"Australia": "au",
	"Austria": "at",
	"Azerbaijan": "az",
	"Bahrain": "bh",
	"Belgium": "be",
	"Brazil": "br",
	"Canada": "ca",
	"China": "cn",
	"France": "fr",
	"Germany": "de",
	"Hungary": "hu",
	"India": "in",
	"Italy": "it",
	"Japan": "jp",
	"Korea": "kr",
	"Malaysia": "my",
	"Mexico": "mx",
	"Monaco": "mc",
	"Morocco": "ma",
	"Netherlands": "nl",
	"Portugal": "pt",
	"Qatar": "qa",
	"Russia": "ru",
	"Saudi Arabia": "sa",
	"Singapore": "sg",
	"South Africa": "za",
	"Spain": "es",
	"Sweden": "se",
	"Switzerland": "ch",
	"Turkey": "tr",
	"UAE": "ae",
	"UK": "gb",
	"USA": "us"
};

// Jolpica shortens a few countries: spelled out as the drivers' countries are
const COUNTRY_NAMES = {
	"Korea": "South Korea",
	"UAE": "United Arab Emirates",
	"UK": "United Kingdom",
	"USA": "United States"
};

const WINNER_POSITION = "1";

/**
 * Lists the names a team raced under, the current one included
 * The current name starts the year after the last former one, as the team details seeder sets it
 * @param {object[]} teams - The teams, as data/teams.json holds them
 * @returns {{ teamSlug: string, name: string, jolpicaIds: string[], yearOfStart: number, yearOfEnd: number|null }[]} The names, with their seasons
 */
function listTeamNames(teams) {
	return teams.flatMap(({ slug, name, jolpicaIds, yearOfStart, yearOfEnd, formerNames }) => [
		...formerNames.map((formerName) => ({ ...formerName, teamSlug: slug })),
		{
			teamSlug: slug,
			name,
			jolpicaIds,
			yearOfStart: formerNames.length ? formerNames.at(-1).yearOfEnd + 1 : yearOfStart,
			yearOfEnd
		}
	]);
}

/**
 * Finds the team that raced under a Jolpica constructor in a season
 * A constructor can gather unrelated teams (Renault in 1977 and in 2002): the season tells them apart
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @param {object} constructor - The constructor, as Jolpica returns it
 * @param {number} season - The season
 * @returns {{ name: string, slug: string|null }} The team, without slug when Formulix does not follow it
 */
function findTeam(teamNames, constructor, season) {
	const teamName = teamNames.find(({ jolpicaIds, yearOfStart, yearOfEnd }) => {
		return jolpicaIds.includes(constructor.constructorId) && yearOfStart <= season && (yearOfEnd === null || season <= yearOfEnd);
	});

	return teamName ? { name: teamName.name, slug: teamName.teamSlug } : { name: constructor.name, slug: null };
}

/**
 * Describes a driver of a race result
 * @param {object} driver - The driver, as Jolpica returns it
 * @param {Map<string, string>} driverSlugs - The Formulix slug of each driver, by Jolpica id
 * @returns {{ jolpicaId: string, name: string, slug: string|null }} The driver, without slug when Formulix does not follow them
 */
function describeDriver({ driverId, givenName, familyName }, driverSlugs) {
	return {
		jolpicaId: driverId,
		name: `${givenName} ${familyName}`,
		slug: driverSlugs.get(driverId) ?? null
	};
}

/**
 * Builds the circuits with the Grands Prix they hosted, from Jolpica data
 * @param {object} sources - The data to build from
 * @param {object[]} sources.circuits - Every circuit, as Jolpica returns them
 * @param {string[]} sources.activeCircuitIds - The Jolpica ids of the circuits on the latest season's calendar
 * @param {object[]} sources.winnerRaces - Every race with its winning results
 * @param {object[]} sources.poleRaces - Every race with its results started first on the grid
 * @param {object[]} sources.drivers - The drivers, as data/drivers.json holds them
 * @param {object[]} sources.teams - The teams, as data/teams.json holds them
 * @returns {object[]} The circuits, each with its Grands Prix in season order
 */
function buildCircuits({ circuits, activeCircuitIds, winnerRaces, poleRaces, drivers, teams }) {
	const driverSlugs = new Map(drivers.filter(({ jolpicaId }) => jolpicaId).map(({ jolpicaId, slug }) => [jolpicaId, slug]));
	const teamNames = listTeamNames(teams);
	// A car shared in the 1950s puts every one of its drivers on the first grid slot, and Jolpica does not tell who started it:
	// the pole position stays unknown rather than going to a driver who may not have started
	const polesByRace = new Map(poleRaces.map((race) => {
		const drivers = new Map(race.Results.map(({ Driver }) => [Driver.driverId, Driver]));

		return [`${race.season}-${race.round}`, drivers.size === 1 ? [...drivers.values()][0] : null];
	}));
	const grandsPrixByCircuit = new Map();

	for (const race of winnerRaces) {
		const season = Number(race.season);
		const pole = polesByRace.get(`${race.season}-${race.round}`);
		const grandPrix = {
			season,
			round: Number(race.round),
			name: race.raceName,
			pole: pole ? describeDriver(pole, driverSlugs) : null,
			// A shared drive credits the win to every driver of the car
			winners: race.Results.filter(({ position }) => position === WINNER_POSITION).map((result) => ({
				...describeDriver(result.Driver, driverSlugs),
				team: findTeam(teamNames, result.Constructor, season)
			}))
		};
		const circuitId = race.Circuit.circuitId;

		grandsPrixByCircuit.set(circuitId, [...(grandsPrixByCircuit.get(circuitId) || []), grandPrix]);
	}

	return circuits.map(({ circuitId, circuitName, Location }) => ({
		slug: circuitId.replaceAll("_", "-"),
		name: circuitName,
		locality: Location.locality,
		country: COUNTRY_NAMES[Location.country] ?? Location.country,
		countryCode: COUNTRY_CODES[Location.country] ?? null,
		isActive: activeCircuitIds.includes(circuitId),
		grandsPrix: (grandsPrixByCircuit.get(circuitId) || []).sort((a, b) => a.season - b.season || a.round - b.round)
	}));
}

/**
 * Keeps the drivers who appear the most often
 * @param {{ jolpicaId: string, name: string, slug: string|null }[]} drivers - The drivers, once per win or pole position
 * @returns {{ count: number, drivers: { name: string, slug: string|null }[] }|null} The leaders, all of them when tied, or null without any driver
 */
function findLeaders(drivers) {
	const counts = new Map();

	for (const { jolpicaId, name, slug } of drivers) {
		counts.set(jolpicaId, { name, slug, count: (counts.get(jolpicaId)?.count || 0) + 1 });
	}

	if (!counts.size) return null;

	const count = Math.max(...[...counts.values()].map((leader) => leader.count));

	return {
		count,
		drivers: [...counts.values()].filter((leader) => leader.count === count).map(({ name, slug }) => ({ name, slug }))
	};
}

/**
 * Computes what a circuit's Grands Prix add up to
 * @param {object[]} grandsPrix - The Grands Prix the circuit hosted, in season order
 * @returns {{ grandsPrixCount: number, firstSeason: number|null, lastSeason: number|null, grandPrixNames: string[], mostWins: object|null, mostPoles: object|null }} The circuit's record
 */
function computeCircuitRecord(grandsPrix) {
	return {
		grandsPrixCount: grandsPrix.length,
		firstSeason: grandsPrix.at(0)?.season ?? null,
		lastSeason: grandsPrix.at(-1)?.season ?? null,
		grandPrixNames: [...new Set(grandsPrix.map(({ name }) => name))],
		mostWins: findLeaders(grandsPrix.flatMap(({ winners }) => winners)),
		mostPoles: findLeaders(grandsPrix.map(({ pole }) => pole).filter(Boolean))
	};
}

/**
 * Checks a driver as sent for a circuit refresh
 * @param {object} driver - The driver
 * @returns {boolean} Whether the Jolpica id and name are set and the slug is a string or null
 */
function isValidDriver(driver) {
	return typeof driver?.jolpicaId === "string" && driver.jolpicaId !== "" &&
		typeof driver.name === "string" && driver.name !== "" &&
		(driver.slug === null || typeof driver.slug === "string");
}

/**
 * Checks a Grand Prix as sent for a circuit refresh
 * @param {object} grandPrix - The Grand Prix
 * @returns {boolean} Whether the season, round, name, pole position and winners are well formed
 */
function isValidGrandPrix(grandPrix) {
	return Number.isInteger(grandPrix?.season) && Number.isInteger(grandPrix.round) &&
		typeof grandPrix.name === "string" && grandPrix.name !== "" &&
		(grandPrix.pole === null || isValidDriver(grandPrix.pole)) &&
		Array.isArray(grandPrix.winners) && grandPrix.winners.length > 0 &&
		grandPrix.winners.every((winner) => isValidDriver(winner) &&
			typeof winner.team?.name === "string" && (winner.team.slug === null || typeof winner.team.slug === "string"));
}

/**
 * Checks a circuit as sent for a circuit refresh
 * @param {object} circuit - The circuit, with its Grands Prix
 * @returns {boolean} Whether the circuit and every one of its Grands Prix are well formed
 */
function isValidCircuit(circuit) {
	return ["slug", "name", "locality", "country"].every((field) => typeof circuit?.[field] === "string" && circuit[field] !== "") &&
		(circuit.countryCode === null || /^[a-z]{2}$/.test(circuit.countryCode)) &&
		typeof circuit.isActive === "boolean" &&
		Array.isArray(circuit.grandsPrix) && circuit.grandsPrix.every(isValidGrandPrix);
}

/**
 * Turns a circuit into database rows, its Grands Prix and their winners nested
 * @param {object} circuit - The circuit, as buildCircuits returns it
 * @returns {object} The circuit row, with its Grand Prix rows under grandsPrix and their winner rows under winners
 */
function toCircuitRow({ grandsPrix, ...circuit }) {
	return {
		...circuit,
		grandsPrix: grandsPrix.map(({ season, round, name, pole, winners }) => ({
			season,
			round,
			name,
			poleJolpicaId: pole?.jolpicaId ?? null,
			poleName: pole?.name ?? null,
			poleSlug: pole?.slug ?? null,
			winners: winners.map(({ jolpicaId, name, slug, team }) => ({
				driverJolpicaId: jolpicaId,
				driverName: name,
				driverSlug: slug,
				teamName: team.name,
				teamSlug: team.slug
			}))
		}))
	};
}

/**
 * Turns a Grand Prix row back into the shape buildCircuits returns
 * @param {object} row - The Grand Prix row, with its winner rows
 * @returns {object} The Grand Prix
 */
function fromGrandPrixRow({ season, round, name, poleJolpicaId, poleName, poleSlug, winners }) {
	return {
		season,
		round,
		name,
		pole: poleJolpicaId ? { jolpicaId: poleJolpicaId, name: poleName, slug: poleSlug } : null,
		winners: winners.map(({ driverJolpicaId, driverName, driverSlug, teamName, teamSlug }) => ({
			jolpicaId: driverJolpicaId,
			name: driverName,
			slug: driverSlug,
			team: { name: teamName, slug: teamSlug }
		}))
	};
}

module.exports = {
	listTeamNames,
	findTeam,
	buildCircuits,
	computeCircuitRecord,
	isValidCircuit,
	toCircuitRow,
	fromGrandPrixRow
};
