const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { findNextGrandPrix, readRaceStart } = require("./calendar.js");

/**
 * Builds a race as Jolpica lists it in a season's calendar
 * @param {string} season - The season
 * @param {string} round - The round
 * @param {string} raceName - The Grand Prix name
 * @param {string} date - The race day, in UTC
 * @param {string} [time] - The race start, in UTC, left out until Jolpica knows it
 * @returns {object} The race
 */
function race(season, round, raceName, date, time) {
	return {
		season,
		round,
		raceName,
		date,
		...(time && { time }),
		Circuit: { circuitId: "red_bull_ring", circuitName: "Red Bull Ring", Location: { lat: "47.2197", long: "14.7647", locality: "Spielberg", country: "Austria" } }
	};
}

const RACES = [
	race("2026", "23", "Qatar Grand Prix", "2026-11-29", "16:00:00Z"),
	race("2026", "24", "Abu Dhabi Grand Prix", "2026-12-06", "13:00:00Z"),
	race("2027", "1", "Australian Grand Prix", "2027-03-14")
];

/**
 * Names the Next Grand Prix at an instant
 * @param {string} now - The instant, in ISO format
 * @returns {string|undefined} Its name, or undefined without any
 */
function nextName(now) {
	return findNextGrandPrix(RACES, new Date(now))?.name;
}

describe("findNextGrandPrix", () => {
	it("gives the first Grand Prix whose race start is to come, with its circuit and its round among the season's", () => {
		assert.deepEqual(findNextGrandPrix(RACES, new Date("2026-11-20T12:00:00Z")), {
			season: 2026,
			round: 23,
			roundCount: 2,
			name: "Qatar Grand Prix",
			raceDay: "2026-11-29",
			startsAt: new Date("2026-11-29T16:00:00Z"),
			circuit: {
				slug: "red-bull-ring",
				name: "Red Bull Ring",
				locality: "Spielberg",
				country: "Austria",
				countryCode: "at",
				latitude: 47.2197,
				longitude: 14.7647
			}
		});
	});

	it("moves on to the next one once the lights go out", () => {
		assert.equal(nextName("2026-11-29T15:59:59Z"), "Qatar Grand Prix");
		assert.equal(nextName("2026-11-29T16:00:00Z"), "Abu Dhabi Grand Prix");
	});

	it("goes on to the next season's first Grand Prix once its calendar is out", () => {
		assert.equal(nextName("2026-12-07T09:00:00Z"), "Australian Grand Prix");
	});

	it("keeps a Grand Prix without a known race start until its race day is over", () => {
		assert.equal(nextName("2027-03-14T23:59:59Z"), "Australian Grand Prix");
		assert.equal(nextName("2027-03-15T00:00:00Z"), undefined);
	});

	it("takes a Grand Prix by its place on the calendar, the order Jolpica lists them in aside", () => {
		assert.equal(findNextGrandPrix([...RACES].reverse(), new Date("2026-11-20T12:00:00Z")).name, "Qatar Grand Prix");
	});

	it("gives null when no Grand Prix is to come", () => {
		assert.equal(findNextGrandPrix([], new Date("2026-11-20T12:00:00Z")), null);
	});
});

describe("readRaceStart", () => {
	it("reads the race start, null until Jolpica knows it", () => {
		assert.deepEqual(readRaceStart(RACES[0]), new Date("2026-11-29T16:00:00Z"));
		assert.equal(readRaceStart(RACES[2]), null);
		assert.equal(readRaceStart({ ...RACES[0], time: "TBC" }), null);
	});
});
