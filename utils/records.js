/**
 * Finds a Record and who holds it: everyone tied on the best mark, in the order given
 * @param {object[]} candidates - The drivers, the teams or the circuits
 * @param {(candidate: object) => number} mark - A candidate's mark, such as a driver's World titles
 * @returns {{ count: number, holders: object[] }|null} The best mark and its holders, or null when nobody has any
 */
function findRecord(candidates, mark) {
	const count = candidates.reduce((best, candidate) => Math.max(best, mark(candidate)), 0);

	if (!count) return null;

	return { count, holders: candidates.filter((candidate) => mark(candidate) === count) };
}

module.exports = { findRecord };
