const { isDeepStrictEqual } = require("node:util");
const { describeCircuit } = require("./circuits.js");
const { countTitles } = require("./standings.js");

const FIGURE_FIELDS = ["podiums", "grandPrixParticipation", "worldChampionshipsTitle"];

// Read out of race results along with the figures, objects and lists among them
const CAREER_FIELDS = ["fastestLaps", "retirements", "bestFinish", "firsts", "recentForm"];

const PODIUM_POSITIONS = ["1", "2", "3"];

// Withdrawn or failed to qualify: an entry, but a start only if a lap was covered
const NON_START_POSITIONS = ["W", "F"];

// Stopped before the end, as opposed to disqualified (D), excluded (E) or still running too far behind (N)
const RETIREMENT_POSITION = "R";

// Race results give the fastest lap of every Grand Prix from 2004 on, of only a few before
const FASTEST_LAPS_SINCE = 2004;

const FASTEST_LAP_RANK = "1";

const RECENT_FORM_LENGTH = 5;

/**
 * Gets the driver's result out of a race returned by Jolpica for a single driver
 * @param {object} race - The race, with the driver's result only
 * @returns {object} The driver's result
 */
function driverResult(race) {
	return race.Results[0];
}

/**
 * Tells whether a race result is a GP start
 * @param {object} result - The result, as Jolpica returns it
 * @returns {boolean} Whether the driver started the Grand Prix
 */
function isGrandPrixStart({ positionText, laps }) {
	return !NON_START_POSITIONS.includes(positionText) || Number(laps) > 0;
}

/**
 * Counts the Grands Prix the driver started
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @returns {number} The number of GP starts
 */
function countGrandPrixStarts(races) {
	return races.map(driverResult).filter(isGrandPrixStart).length;
}

/**
 * Counts the Grands Prix the driver finished in the top three
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @returns {number} The number of podiums
 */
function countPodiums(races) {
	return races.map(driverResult).filter(({ positionText }) => PODIUM_POSITIONS.includes(positionText)).length;
}

/**
 * Tells whether a race result is a finish with a place, whatever stopped the car once classified
 * @param {object} result - The result, as Jolpica returns it
 * @returns {boolean} Whether the driver was classified at a place
 */
function isPlaced({ positionText }) {
	return /^\d+$/.test(positionText);
}

/**
 * Counts the Fastest laps the driver set since race results give them for every Grand Prix
 * @param {object[]} races - The driver's races, as Jolpica returns them, in season order
 * @returns {number|null} The number of Fastest laps, or null for a driver without a Grand Prix since 2004
 */
function countFastestLaps(races) {
	const countedRaces = races.filter(({ season }) => Number(season) >= FASTEST_LAPS_SINCE);

	if (!countedRaces.length) return null;

	return countedRaces.map(driverResult).filter(({ FastestLap }) => FastestLap?.rank === FASTEST_LAP_RANK).length;
}

/**
 * Counts the GP starts the driver stopped before the end of
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @returns {number} The number of Retirements
 */
function countRetirements(races) {
	return races.map(driverResult).filter(({ positionText }) => positionText === RETIREMENT_POSITION).length;
}

/**
 * Finds the driver's highest place at the end of a Grand Prix race and how many times they finished there
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @returns {{ position: number, count: number }|null} The Best finish, or null for a driver never classified
 */
function findBestFinish(races) {
	const positions = races.map(driverResult).filter(isPlaced).map(({ positionText }) => Number(positionText));

	if (!positions.length) return null;

	const position = Math.min(...positions);

	return { position, count: positions.filter((place) => place === position).length };
}

/**
 * Describes the Grand Prix of a race, as the driver's page links it to its circuit
 * @param {object} race - The race, as Jolpica returns it
 * @returns {{ season: number, round: number, name: string, circuit: { name: string, slug: string, countryCode: string|null } }} The Grand Prix
 */
function describeGrandPrix({ season, round, raceName, Circuit }) {
	const { name, slug, countryCode } = describeCircuit(Circuit);

	return { season: Number(season), round: Number(round), name: raceName, circuit: { name, slug, countryCode } };
}

/**
 * Finds the driver's first GP start and first Podium, the Firsts race results tell
 * @param {object[]} races - The driver's races, as Jolpica returns them, in season order
 * @returns {{ start: object|null, podium: object|null }} Each Grand Prix, as describeGrandPrix gives it, or null when it has not come yet
 */
function findFirsts(races) {
	const firstStart = races.find((race) => isGrandPrixStart(driverResult(race)));
	const firstPodium = races.find((race) => PODIUM_POSITIONS.includes(driverResult(race).positionText));

	return {
		start: firstStart ? describeGrandPrix(firstStart) : null,
		podium: firstPodium ? describeGrandPrix(firstPodium) : null
	};
}

/**
 * Reads the results of the driver's latest Grands Prix, their Recent form
 * @param {object[]} races - The driver's races, as Jolpica returns them, in season order
 * @param {boolean} hasCurrentTeam - Whether the driver raced the latest Grand Prix
 * @returns {object[]|null} The latest Grands Prix, the oldest first, each with its result as race results classify it ("1", "R", "D"...), or null for a driver without a Current team
 */
function readRecentForm(races, hasCurrentTeam) {
	if (!hasCurrentTeam) return null;

	return races.slice(-RECENT_FORM_LENGTH).map((race) => ({ ...describeGrandPrix(race), result: driverResult(race).positionText }));
}

/**
 * Reads what a driver's page tells of their career out of their race results, beyond the figures
 * @param {object[]} races - The driver's races, as Jolpica returns them, in season order
 * @param {boolean} hasCurrentTeam - Whether the driver raced the latest Grand Prix
 * @returns {{ fastestLaps: number|null, retirements: number, bestFinish: object|null, firsts: object, recentForm: object[]|null }} The driver's career
 */
function readDriverCareer(races, hasCurrentTeam) {
	return {
		fastestLaps: countFastestLaps(races),
		retirements: countRetirements(races),
		bestFinish: findBestFinish(races),
		firsts: findFirsts(races),
		recentForm: readRecentForm(races, hasCurrentTeam)
	};
}

/**
 * Adds to the Firsts race results tell the first Grand Prix win and first Pole position, as the Grands Prix give them
 * @param {{ start: object|null, podium: object|null }|null} firsts - The first GP start and Podium, null for a driver not refreshed since they were kept
 * @param {object[]} winsAndPoles - The Grands Prix the driver won or started from pole position, the latest first, as listDriverWinsAndPoles gives them
 * @returns {{ start: object|null, podium: object|null, win: object|null, pole: object|null }} The Firsts, each Grand Prix with its circuit, or null when it has not come yet
 */
function addFirstWinAndPole(firsts, winsAndPoles) {
	const describe = (grandPrix) => grandPrix ? { season: grandPrix.season, round: grandPrix.round, name: grandPrix.name, circuit: grandPrix.circuit } : null;

	return {
		start: firsts?.start ?? null,
		podium: firsts?.podium ?? null,
		win: describe(winsAndPoles.findLast(({ isWin }) => isWin)),
		pole: describe(winsAndPoles.findLast(({ isPole }) => isPole))
	};
}

/**
 * Computes a driver's figures from their race results and drivers' standings
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @param {object[]} standings - The driver's standings, as buildDriverStandings returns them
 * @returns {{ podiums: number, grandPrixParticipation: number, worldChampionshipsTitle: number }} The driver's figures
 */
function computeDriverFigures(races, standings) {
	return {
		podiums: countPodiums(races),
		grandPrixParticipation: countGrandPrixStarts(races),
		worldChampionshipsTitle: countTitles(standings)
	};
}

/**
 * Checks the figures sent for a driver
 * @param {object} entry - The figures, with the driver's slug
 * @returns {boolean} Whether the slug is set and every figure is a natural number
 */
function isValidDriverFigures(entry) {
	return typeof entry?.slug === "string" && entry.slug !== "" &&
		FIGURE_FIELDS.every((field) => Number.isInteger(entry[field]) && entry[field] >= 0);
}

/**
 * Tells whether a value is a natural number
 * @param {unknown} value - The value
 * @returns {boolean} Whether it is an integer, zero or more
 */
function isNaturalNumber(value) {
	return Number.isInteger(value) && value >= 0;
}

/**
 * Checks a Grand Prix as the drivers' refresh describes it
 * @param {object} grandPrix - The Grand Prix
 * @returns {boolean} Whether its season, round, name and circuit are well formed
 */
function isValidCareerGrandPrix(grandPrix) {
	const { season, round, name, circuit } = grandPrix ?? {};

	return Number.isInteger(season) && Number.isInteger(round) && typeof name === "string" && name !== "" &&
		typeof circuit?.name === "string" && typeof circuit.slug === "string" && circuit.slug !== "" &&
		(circuit.countryCode === null || typeof circuit.countryCode === "string");
}

/**
 * Checks the career sent for a driver
 * @param {object} entry - The career, with the driver's slug
 * @returns {boolean} Whether each part is well formed, null where the driver has none
 */
function isValidDriverCareer(entry) {
	const { fastestLaps, retirements, bestFinish, firsts, recentForm } = entry ?? {};

	return (fastestLaps === null || isNaturalNumber(fastestLaps)) && isNaturalNumber(retirements) &&
		(bestFinish === null || (Number.isInteger(bestFinish?.position) && bestFinish.position > 0 && Number.isInteger(bestFinish.count) && bestFinish.count > 0)) &&
		(firsts?.start === null || isValidCareerGrandPrix(firsts?.start)) && (firsts.podium === null || isValidCareerGrandPrix(firsts.podium)) &&
		(recentForm === null || (Array.isArray(recentForm) && recentForm.length <= RECENT_FORM_LENGTH &&
			recentForm.every((grandPrix) => isValidCareerGrandPrix(grandPrix) && typeof grandPrix.result === "string" && grandPrix.result !== "")));
}

/**
 * Tells whether a refreshed field keeps its value, an object or a list compared by content
 * The database gives an object back with its keys in its own order: they do not count
 * @param {unknown} before - The value the database holds
 * @param {unknown} after - The value the refresh sends
 * @returns {boolean} Whether both are the same
 */
function isSameValue(before, after) {
	return isDeepStrictEqual(before, after);
}

module.exports = {
	FIGURE_FIELDS,
	CAREER_FIELDS,
	countFastestLaps,
	countRetirements,
	findBestFinish,
	findFirsts,
	readRecentForm,
	readDriverCareer,
	addFirstWinAndPole,
	isValidDriverCareer,
	isSameValue,
	isGrandPrixStart,
	countGrandPrixStarts,
	countPodiums,
	computeDriverFigures,
	isValidDriverFigures
};
