const { describeCircuit } = require("./circuits.js");
const { CALENDAR } = require("./constants.js");
const { fetchRaces } = require("./jolpica.js");

let races = null;
let racesReadAt = 0;
let reading = null;

/**
 * Reads the calendar of the current year and of the next one, which Jolpica lists once it is known
 * Read again from Jolpica a few times a day; should Jolpica fail meanwhile, the last calendar read stands
 * @returns {Promise<object[]>} The races, as Jolpica lists them in a season's calendar
 */
async function readRaces() {
	if (races && Date.now() - racesReadAt < CALENDAR.MAX_AGE_MS) return races;

	// The requests arriving during a read wait for the same one
	reading ??= (async () => {
		const year = new Date().getUTCFullYear();

		try {
			races = (await Promise.all([year, year + 1].map(fetchRaces))).flat();
			racesReadAt = Date.now();
		} catch (error) {
			if (!races) throw error;

			console.error(`Calendar not read again: ${error.message}`);
		} finally {
			reading = null;
		}

		return races;
	})();

	return reading;
}

/**
 * Reads the race start of a race
 * @param {{ date: string, time?: string }} race - The race, as Jolpica lists it in a season's calendar
 * @returns {Date|null} The race start, or null while Jolpica leaves the time out
 */
function readRaceStart({ date, time }) {
	if (!time) return null;

	const startsAt = new Date(`${date}T${time}`);

	return Number.isNaN(startsAt.getTime()) ? null : startsAt;
}

/**
 * Finds the Next Grand Prix: the first one whose race start is to come, or whose race day is not over while its race start is unknown
 * @param {object[]} races - The races, as Jolpica lists them in a season's calendar
 * @param {Date} now - The instant
 * @returns {{ season: number, round: number, roundCount: number, name: string, raceDay: string, startsAt: Date|null, circuit: object }|null} The Grand Prix, or null when none is to come
 */
function findNextGrandPrix(races, now) {
	const today = now.toISOString().slice(0, 10);
	const [next] = races
		.filter((race) => {
			const startsAt = readRaceStart(race);

			return startsAt ? startsAt > now : race.date >= today;
		})
		.sort((a, b) => Number(a.season) - Number(b.season) || Number(a.round) - Number(b.round));

	if (!next) return null;

	return {
		season: Number(next.season),
		round: Number(next.round),
		roundCount: races.filter(({ season }) => season === next.season).length,
		name: next.raceName,
		raceDay: next.date,
		startsAt: readRaceStart(next),
		circuit: describeCircuit(next.Circuit)
	};
}

module.exports = { readRaces, readRaceStart, findNextGrandPrix };
