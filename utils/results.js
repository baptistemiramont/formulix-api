const { findConstructorTeam } = require("./teams.js");

// Withdrawn or failed to qualify: an entry, but no start
const NOT_STARTED = ["W", "F"];

// Stopped before the end, as opposed to disqualified (D), excluded (E) or still running too far behind (N)
const RETIREMENT = "R";

/**
 * Reads a driver's result in a race as Formulix keeps it
 * Race results mark as withdrawn some drivers who stopped after covering laps: a GP start, so a Retirement
 * @param {{ positionText: string, laps: string }} result - The result, as Jolpica returns it
 * @returns {string} The place, or a letter ("R", "D", "W"...)
 */
function readResult({ positionText, laps }) {
	return NOT_STARTED.includes(positionText) && Number(laps) > 0 ? RETIREMENT : positionText;
}

/**
 * Tells whether a Race result is a GP start
 * @param {string} result - The result, as readResult gives it
 * @returns {boolean} Whether the driver started the Grand Prix
 */
function isGrandPrixStart(result) {
	return !NOT_STARTED.includes(result);
}

/**
 * Reads a driver's Race results out of their races
 * A driver who shared cars in the 1950s keeps their best place, which race results list first, and the points of every car
 * @param {object[]} races - The driver's races, as Jolpica returns them, each with the driver's results only
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @returns {{ season: number, round: number, result: string, points: number, grid: number, team: { name: string, slug: string|null } }[]} The Race results, in season order
 */
function readRaceResults(races, teamNames) {
	return races.map(({ season, round, Results }) => ({
		season: Number(season),
		round: Number(round),
		result: readResult(Results[0]),
		// Shared points come as fractions: rounded, they add up as the championship counted them
		points: Math.round(Results.reduce((total, { points }) => total + Number(points), 0) * 100) / 100,
		// The place on the starting grid, 0 for a start from the pit lane
		grid: Number(Results[0].grid),
		team: findConstructorTeam(teamNames, Results[0].Constructor, Number(season))
	}));
}

/**
 * Checks a Race result as sent for a refresh
 * @param {object} raceResult - The Race result
 * @returns {boolean} Whether its season, round, result, points, grid and team are well formed
 */
function isValidRaceResult(raceResult) {
	const { season, round, result, points, grid, team } = raceResult ?? {};

	return Number.isInteger(season) && Number.isInteger(round) && round > 0 &&
		typeof result === "string" && /^(\d+|[A-Z])$/.test(result) &&
		typeof points === "number" && Number.isFinite(points) && points >= 0 &&
		Number.isInteger(grid) && grid >= 0 &&
		typeof team?.name === "string" && team.name !== "" && (team.slug === null || typeof team.slug === "string");
}

/**
 * Checks a driver's Race results as sent for a refresh
 * @param {object} entry - The driver's slug and Race results
 * @returns {boolean} Whether the slug is set and every Race result is well formed
 */
function isValidDriverRaceResults(entry) {
	return typeof entry?.slug === "string" && entry.slug !== "" && Array.isArray(entry.results) && entry.results.every(isValidRaceResult);
}

/**
 * Lines a driver's Race results up with a season's rounds
 * @param {number[]} rounds - The season's rounds, in order
 * @param {{ round: number, result: string, points: number }[]} raceResults - The driver's Race results of the season
 * @returns {({ result: string, points: number }|null)[]} The Race result at each round, null where the driver was not entered
 */
function alignRaceResults(rounds, raceResults) {
	const resultsByRound = new Map(raceResults.map(({ round, result, points }) => [round, { result, points }]));

	return rounds.map((round) => resultsByRound.get(round) ?? null);
}

// Behind every place: a Retirement, or a car still running too far behind; a disqualification comes behind those too
const RETIREMENT_OR_TOO_FAR_BEHIND = ["R", "N"];
const BEHIND_EVERY_PLACE = 1000;
const BEHIND_EVERY_RETIREMENT = 2000;

/**
 * Orders a Race result for a Teammate duel: the lower, the further ahead
 * @param {string} result - The result, as readResult reads it
 * @returns {number} The place, or a number behind every place for a Retirement, a car not classified or a disqualification
 */
function orderResult(result) {
	if (/^\d+$/.test(result)) return Number(result);

	return RETIREMENT_OR_TOO_FAR_BEHIND.includes(result) ? BEHIND_EVERY_PLACE : BEHIND_EVERY_RETIREMENT;
}

/**
 * Compares where two drivers ended or started, the lower ahead
 * @param {number} order - The driver's Race result as orderResult gives it, or their grid slot
 * @param {number} teammateOrder - Their Teammate's, alike
 * @returns {"ahead"|"behind"|null} Where the driver ended, null when neither is ahead
 */
function compareOrders(order, teammateOrder) {
	if (order === teammateOrder) return null;

	return order < teammateOrder ? "ahead" : "behind";
}

/**
 * Rounds points as the championship counts them, shared ones as fractions
 * @param {number} points - The points
 * @returns {number} The points, to two decimals
 */
function roundPoints(points) {
	return Math.round(points * 100) / 100;
}

/**
 * Lists a driver's Teammate duels, season by season
 * @param {object[]} cars - Every car of the driver's team at each of the driver's Grands Prix, theirs included: season, round, result, points, grid, teamName, teamSlug and driver
 * @param {string} driverSlug - The driver's slug
 * @returns {object[]} A duel per season and Teammate, the latest season first, the Teammate of the most Grands Prix first
 */
function listTeammateDuels(cars, driverSlug) {
	const duels = new Map();

	for (const grandPrixCars of Map.groupBy(cars, ({ season, round }) => `${season}-${round}`).values()) {
		// A team with more cars than two at a Grand Prix gave its drivers no Teammate there
		if (grandPrixCars.length !== 2) continue;

		const car = grandPrixCars.find(({ driver }) => driver.slug === driverSlug);
		const teammateCar = grandPrixCars.find(({ driver }) => driver.slug !== driverSlug);

		// A Grand Prix one of them did not start is no duel
		if (!car || !teammateCar || [car, teammateCar].some(({ result }) => !isGrandPrixStart(result))) continue;

		const key = `${car.season}-${teammateCar.driver.slug}`;

		if (!duels.has(key)) {
			const { firstName, lastName, slug } = teammateCar.driver;

			duels.set(key, {
				season: car.season,
				teammate: { firstName, lastName, slug },
				team: { name: car.teamName, slug: car.teamSlug },
				grandsPrix: 0,
				race: { ahead: 0, behind: 0 },
				grid: { ahead: 0, behind: 0 },
				points: { driver: 0, teammate: 0 }
			});
		}

		const duel = duels.get(key);
		const race = compareOrders(orderResult(car.result), orderResult(teammateCar.result));

		duel.grandsPrix++;
		duel.points.driver += car.points;
		duel.points.teammate += teammateCar.points;
		if (race) duel.race[race]++;

		// A result kept from before the grid was is left out of the grid's duel
		if (car.grid !== null && teammateCar.grid !== null) {
			// A start from the pit lane comes behind the whole grid
			const grid = compareOrders(car.grid || Infinity, teammateCar.grid || Infinity);

			if (grid) duel.grid[grid]++;
		}
	}

	return [...duels.values()]
		.map((duel) => ({ ...duel, points: { driver: roundPoints(duel.points.driver), teammate: roundPoints(duel.points.teammate) } }))
		.sort((a, b) => b.season - a.season || b.grandsPrix - a.grandsPrix);
}

const PODIUM_RESULTS = ["1", "2", "3"];

/**
 * Reads a driver's Career progression: their Grand Prix wins and Podiums added up GP start after GP start
 * @param {{ season: number, round: number, result: string }[]} raceResults - The driver's Race results, in any order
 * @returns {{ wins: number[], podiums: number[], seasons: { season: number, start: number }[] }} The wins and Podiums after each GP start, the first one at index 0, and the GP start each season began with
 */
function readCareerProgression(raceResults) {
	const starts = raceResults
		.filter(({ result }) => isGrandPrixStart(result))
		.sort((a, b) => a.season - b.season || a.round - b.round);
	const progression = { wins: [], podiums: [], seasons: [] };
	let wins = 0;
	let podiums = 0;

	starts.forEach(({ season, result }, index) => {
		if (result === "1") wins++;
		if (PODIUM_RESULTS.includes(result)) podiums++;

		progression.wins.push(wins);
		progression.podiums.push(podiums);

		if (progression.seasons.at(-1)?.season !== season) progression.seasons.push({ season, start: index + 1 });
	});

	return progression;
}

module.exports = {
	RETIREMENT,
	readResult,
	isGrandPrixStart,
	readRaceResults,
	readCareerProgression,
	listTeammateDuels,
	isValidDriverRaceResults,
	alignRaceResults
};
