const { listTeamNames, findConstructorTeam } = require("./teams.js");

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
 * Turns a circuit's Jolpica id into its Formulix slug
 * @param {string} circuitId - The Jolpica id, e.g. "red_bull_ring"
 * @returns {string} The slug, e.g. "red-bull-ring"
 */
function toCircuitSlug(circuitId) {
	return circuitId.replaceAll("_", "-");
}

/**
 * Describes a circuit as Formulix names it
 * @param {object} circuit - The circuit, as Jolpica returns it
 * @returns {{ slug: string, name: string, locality: string, country: string, countryCode: string|null, latitude: number, longitude: number }} The circuit, its country spelled out and its position in degrees
 */
function describeCircuit({ circuitId, circuitName, Location }) {
	return {
		slug: toCircuitSlug(circuitId),
		name: circuitName,
		locality: Location.locality,
		country: COUNTRY_NAMES[Location.country] ?? Location.country,
		countryCode: COUNTRY_CODES[Location.country] ?? null,
		// Jolpica gives them as text
		latitude: Number(Location.lat),
		longitude: Number(Location.long)
	};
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
		const results = new Map(race.Results.map((result) => [result.Driver.driverId, result]));

		return [`${race.season}-${race.round}`, results.size === 1 ? [...results.values()][0] : null];
	}));
	const grandsPrixByCircuit = new Map();

	for (const race of winnerRaces) {
		const season = Number(race.season);
		const pole = polesByRace.get(`${race.season}-${race.round}`);
		const grandPrix = {
			season,
			round: Number(race.round),
			name: race.raceName,
			// The team of the car first on the grid takes the pole position too
			pole: pole ? { ...describeDriver(pole.Driver, driverSlugs), team: findConstructorTeam(teamNames, pole.Constructor, season) } : null,
			// A shared drive credits the win to every driver of the car
			winners: race.Results.filter(({ position }) => position === WINNER_POSITION).map((result) => ({
				...describeDriver(result.Driver, driverSlugs),
				team: findConstructorTeam(teamNames, result.Constructor, season)
			}))
		};
		const circuitId = race.Circuit.circuitId;

		grandsPrixByCircuit.set(circuitId, [...(grandsPrixByCircuit.get(circuitId) || []), grandPrix]);
	}

	return circuits.map((circuit) => ({
		...describeCircuit(circuit),
		isActive: activeCircuitIds.includes(circuit.circuitId),
		grandsPrix: (grandsPrixByCircuit.get(circuit.circuitId) || []).sort((a, b) => a.season - b.season || a.round - b.round)
	}));
}

/**
 * Keeps the drivers who appear the most often
 * @param {{ jolpicaId: string, name: string, slug: string|null }[]} drivers - The drivers, once per win or pole position
 * @returns {{ count: number, drivers: { name: string, slug: string|null }[] }|null} The drivers who appear the most, all of them when tied, or null without any driver
 */
function findMostFrequent(drivers) {
	const counts = new Map();

	for (const { jolpicaId, name, slug } of drivers) {
		counts.set(jolpicaId, { name, slug, count: (counts.get(jolpicaId)?.count || 0) + 1 });
	}

	if (!counts.size) return null;

	const count = Math.max(...[...counts.values()].map((counted) => counted.count));

	return {
		count,
		drivers: [...counts.values()].filter((counted) => counted.count === count).map(({ name, slug }) => ({ name, slug }))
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
		mostWins: findMostFrequent(grandsPrix.flatMap(({ winners }) => winners)),
		mostPoles: findMostFrequent(grandsPrix.map(({ pole }) => pole).filter(Boolean))
	};
}

/**
 * Checks a driver as sent for a circuit refresh
 * @param {object} driver - The driver
 * @returns {boolean} Whether the Jolpica id and name are set and the slug is a string or null
 */
function isValidGrandPrixDriver(driver) {
	return typeof driver?.jolpicaId === "string" && driver.jolpicaId !== "" &&
		typeof driver.name === "string" && driver.name !== "" &&
		(driver.slug === null || typeof driver.slug === "string");
}

/**
 * Checks a driver and the team of their car as sent for a circuit refresh
 * @param {object} driver - The winner or the driver on pole position
 * @returns {boolean} Whether the driver is well formed and the team named, its slug a string or null
 */
function isValidDriverWithTeam(driver) {
	return isValidGrandPrixDriver(driver) &&
		typeof driver.team?.name === "string" && (driver.team.slug === null || typeof driver.team.slug === "string");
}

/**
 * Checks a Grand Prix as sent for a circuit refresh
 * @param {object} grandPrix - The Grand Prix
 * @returns {boolean} Whether the season, round, name, pole position and winners are well formed
 */
function isValidGrandPrix(grandPrix) {
	return Number.isInteger(grandPrix?.season) && Number.isInteger(grandPrix.round) &&
		typeof grandPrix.name === "string" && grandPrix.name !== "" &&
		(grandPrix.pole === null || isValidDriverWithTeam(grandPrix.pole)) &&
		Array.isArray(grandPrix.winners) && grandPrix.winners.length > 0 &&
		grandPrix.winners.every(isValidDriverWithTeam);
}

/**
 * Checks a coordinate as sent for a circuit refresh
 * @param {unknown} degrees - The latitude or longitude
 * @param {number} limit - Its largest value either side of zero: 90 for a latitude, 180 for a longitude
 * @returns {boolean} Whether it is a number of degrees on the globe
 */
function isValidCoordinate(degrees, limit) {
	return typeof degrees === "number" && Math.abs(degrees) <= limit;
}

/**
 * Checks a circuit as sent for a circuit refresh
 * @param {object} circuit - The circuit, with its Grands Prix
 * @returns {boolean} Whether the circuit and every one of its Grands Prix are well formed
 */
function isValidCircuit(circuit) {
	return ["slug", "name", "locality", "country"].every((field) => typeof circuit?.[field] === "string" && circuit[field] !== "") &&
		(circuit.countryCode === null || /^[a-z]{2}$/.test(circuit.countryCode)) &&
		isValidCoordinate(circuit.latitude, 90) && isValidCoordinate(circuit.longitude, 180) &&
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
			poleTeamName: pole?.team.name ?? null,
			poleTeamSlug: pole?.team.slug ?? null,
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
function fromGrandPrixRow({ season, round, name, poleJolpicaId, poleName, poleSlug, poleTeamName, poleTeamSlug, winners }) {
	return {
		season,
		round,
		name,
		pole: poleJolpicaId ? { jolpicaId: poleJolpicaId, name: poleName, slug: poleSlug, team: { name: poleTeamName, slug: poleTeamSlug } } : null,
		winners: winners.map(({ driverJolpicaId, driverName, driverSlug, teamName, teamSlug }) => ({
			jolpicaId: driverJolpicaId,
			name: driverName,
			slug: driverSlug,
			team: { name: teamName, slug: teamSlug }
		}))
	};
}

/**
 * Orders Grands Prix the latest first, as the app lists them
 * @param {{ season: number, round: number }} a - A Grand Prix
 * @param {{ season: number, round: number }} b - Another Grand Prix
 * @returns {number} Negative when the first one is the latest
 */
function compareLatestFirst(a, b) {
	return b.season - a.season || b.round - a.round;
}

/**
 * Lists the Grands Prix a driver won or started from pole position, with what their page shows of each
 * @param {object[]} grandsPrix - Grands Prix as fromGrandPrixRow returns them, each with its circuit's name, slug and countryCode
 * @param {string} driverSlug - The driver's slug
 * @returns {{ grandPrixWins: number, polePositions: number, winsAndPoles: object[] }} Their Grand Prix wins, their Pole positions and those Grands Prix, the latest first
 */
function listDriverWinsAndPoles(grandsPrix, driverSlug) {
	const winsAndPoles = grandsPrix.flatMap(({ season, round, name, circuit, pole, winners }) => {
		const win = winners.find(({ slug }) => slug === driverSlug);
		const isPole = pole?.slug === driverSlug;

		if (!win && !isPole) return [];

		// One car: the team they won with is the one they started first on the grid for
		return [{ season, round, name, circuit, team: (win ?? pole).team, isWin: Boolean(win), isPole }];
	}).sort(compareLatestFirst);

	return {
		grandPrixWins: winsAndPoles.filter(({ isWin }) => isWin).length,
		polePositions: winsAndPoles.filter(({ isPole }) => isPole).length,
		winsAndPoles
	};
}

/**
 * Lists the Grands Prix a team won or started from pole position, whichever of its names it raced under, with what its page shows of each
 * @param {object[]} grandsPrix - Grands Prix as fromGrandPrixRow returns them, each with its circuit's name, slug and countryCode
 * @param {string} teamSlug - The team's slug
 * @returns {{ grandPrixWins: number, polePositions: number, winsAndPoles: object[] }} Its Grand Prix wins, its Pole positions and those Grands Prix, the latest first
 */
function listTeamWinsAndPoles(grandsPrix, teamSlug) {
	const winsAndPoles = grandsPrix.flatMap(({ season, round, name, circuit, pole, winners }) => {
		// A car shared in the 1950s gives its team one win, whoever of its drivers won it
		const teamWinners = winners.filter(({ team }) => team.slug === teamSlug).map(({ name, slug }) => ({ name, slug }));
		const teamPole = pole?.team.slug === teamSlug ? { name: pole.name, slug: pole.slug } : null;

		if (!teamWinners.length && !teamPole) return [];

		return [{ season, round, name, circuit, winners: teamWinners, pole: teamPole }];
	}).sort(compareLatestFirst);

	return {
		grandPrixWins: winsAndPoles.filter(({ winners }) => winners.length).length,
		polePositions: winsAndPoles.filter(({ pole }) => pole).length,
		winsAndPoles
	};
}

module.exports = {
	toCircuitSlug,
	describeCircuit,
	buildCircuits,
	computeCircuitRecord,
	isValidCircuit,
	toCircuitRow,
	fromGrandPrixRow,
	listDriverWinsAndPoles,
	listTeamWinsAndPoles
};
