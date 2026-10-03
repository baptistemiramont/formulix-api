const { countTitles } = require("./standings.js");

const FIGURE_FIELDS = ["podiums", "grandPrixParticipation", "worldChampionshipsTitle"];

const PODIUM_POSITIONS = ["1", "2", "3"];

// Withdrawn or failed to qualify: an entry, but a start only if a lap was covered
const NON_START_POSITIONS = ["W", "F"];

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

module.exports = {
	FIGURE_FIELDS,
	isGrandPrixStart,
	countGrandPrixStarts,
	countPodiums,
	computeDriverFigures,
	isValidDriverFigures
};
