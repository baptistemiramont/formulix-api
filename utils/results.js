const { findTeam } = require("./teams.js");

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
		result: Results[0].positionText,
		// Shared points come as fractions: rounded, they add up as the championship counted them
		points: Math.round(Results.reduce((total, { points }) => total + Number(points), 0) * 100) / 100,
		// The place on the starting grid, 0 for a start from the pit lane
		grid: Number(Results[0].grid),
		team: findTeam(teamNames, Results[0].Constructor, Number(season))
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

module.exports = {
	readRaceResults,
	isValidRaceResult,
	isValidDriverRaceResults,
	alignRaceResults
};
