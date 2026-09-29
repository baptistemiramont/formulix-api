const IDENTITY_FIELDS = ["raceNumber", "code", "dateOfBirth", "wikipediaUrl"];

/**
 * Reads a driver's identity out of their race results, each of which carries it
 * The race number is the one the driver races under today, 1 when the world champion takes it
 * @param {object[]} races - The driver's races, as Jolpica returns them
 * @returns {{ raceNumber: number|null, code: string|null, dateOfBirth: string|null, wikipediaUrl: string|null }} The driver's identity, null where Jolpica has nothing
 */
function readDriverIdentity(races) {
	const { permanentNumber, code, dateOfBirth, url } = races.at(-1)?.Results[0].Driver ?? {};

	return {
		raceNumber: permanentNumber ? Number(permanentNumber) : null,
		code: code ?? null,
		dateOfBirth: dateOfBirth ?? null,
		// Jolpica still links Wikipedia over http
		wikipediaUrl: url ? url.replace(/^http:/, "https:") : null
	};
}

/**
 * Checks the identity sent for a driver
 * @param {object} entry - The identity, with the driver's slug
 * @returns {boolean} Whether each field is well formed or null
 */
function isValidDriverIdentity(entry) {
	const { raceNumber, code, dateOfBirth, wikipediaUrl } = entry ?? {};

	return (raceNumber === null || (Number.isInteger(raceNumber) && raceNumber > 0)) &&
		(code === null || /^[A-Z]{3}$/.test(code)) &&
		(dateOfBirth === null || /^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth)) &&
		(wikipediaUrl === null || /^https:\/\/\S+$/.test(wikipediaUrl));
}

module.exports = {
	IDENTITY_FIELDS,
	readDriverIdentity,
	isValidDriverIdentity
};
