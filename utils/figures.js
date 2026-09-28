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
 * Counts the Grands Prix the driver started
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @returns {number} The number of GP starts
 */
function countGrandPrixStarts(races) {
	return races.map(driverResult).filter(({ positionText, laps }) => {
		return !NON_START_POSITIONS.includes(positionText) || Number(laps) > 0;
	}).length;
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
 * Counts the drivers' championships won by the driver
 * @param {string} jolpicaId - The driver's Jolpica id
 * @param {Map<string, string>} champions - The Jolpica id of the champion of each finished season
 * @returns {number} The number of world titles
 */
function countWorldTitles(jolpicaId, champions) {
	return [...champions.values()].filter((champion) => champion === jolpicaId).length;
}

/**
 * Computes a driver's figures from their race results
 * @param {string} jolpicaId - The driver's Jolpica id
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @param {Map<string, string>} champions - The Jolpica id of the champion of each finished season
 * @returns {{ podiums: number, grandPrixParticipation: number, worldChampionshipsTitle: number }} The driver's figures
 */
function computeDriverFigures(jolpicaId, races, champions) {
	return {
		podiums: countPodiums(races),
		grandPrixParticipation: countGrandPrixStarts(races),
		worldChampionshipsTitle: countWorldTitles(jolpicaId, champions)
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
	countGrandPrixStarts,
	countPodiums,
	countWorldTitles,
	computeDriverFigures,
	isValidDriverFigures
};
