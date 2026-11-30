const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { readRaceResults, isValidDriverRaceResults, alignRaceResults } = require("./results.js");
const { listTeamNames } = require("./teams.js");

const TEAM_NAMES = listTeamNames([
	{ name: "Ferrari", slug: "ferrari", jolpicaIds: ["ferrari"], yearOfStart: 1950, yearOfEnd: null, formerNames: [] },
	{ name: "Mercedes", slug: "mercedes", jolpicaIds: ["mercedes"], yearOfStart: 1954, yearOfEnd: null, formerNames: [] }
]);

/**
 * Builds a race as Jolpica returns it for a single driver
 * @param {string} season - The season
 * @param {string} round - The round
 * @param {object[]} results - The driver's results, each a position, points and a constructor
 * @returns {object} The race
 */
function race(season, round, results) {
	return {
		season,
		round,
		Results: results.map(([positionText, points, constructorId, grid = "1"]) => ({ positionText, points, grid, Constructor: { constructorId, name: constructorId } }))
	};
}

describe("readRaceResults", () => {
	it("reads the place, the points and the team of the car", () => {
		assert.deepEqual(readRaceResults([race("2024", "1", [["3", "15", "ferrari"]]), race("2024", "2", [["R", "0", "ferrari"]])], TEAM_NAMES), [
			{ season: 2024, round: 1, result: "3", points: 15, grid: 1, team: { name: "Ferrari", slug: "ferrari" } },
			{ season: 2024, round: 2, result: "R", points: 0, grid: 1, team: { name: "Ferrari", slug: "ferrari" } }
		]);
	});

	it("keeps the best place of a driver who shared cars, with the points of every one of them", () => {
		const [shared] = readRaceResults([race("1955", "1", [["1", "4", "mercedes"], ["4", "1.5", "mercedes"]])], TEAM_NAMES);

		assert.equal(shared.result, "1");
		assert.equal(shared.points, 5.5);
	});

	it("rounds shared points as the championship counted them", () => {
		const [shared] = readRaceResults([race("1956", "1", [["4", "0.333333", "ferrari"], ["5", "0.333333", "ferrari"], ["6", "0.333333", "ferrari"]])], TEAM_NAMES);

		assert.equal(shared.points, 1);
	});

	it("names a team Formulix does not follow, without slug", () => {
		const [result] = readRaceResults([race("1952", "3", [["8", "0", "frazer_nash"]])], TEAM_NAMES);

		assert.deepEqual(result.team, { name: "frazer_nash", slug: null });
	});
});

describe("isValidDriverRaceResults", () => {
	const entry = { slug: "lewis-hamilton", results: [{ season: 2024, round: 1, result: "7", points: 6, grid: 8, team: { name: "Mercedes", slug: "mercedes" } }] };

	it("accepts well formed Race results", () => {
		assert.equal(isValidDriverRaceResults(entry), true);
		assert.equal(isValidDriverRaceResults({ ...entry, results: [] }), true);
	});

	it("turns down a missing slug, a malformed result or negative points", () => {
		const [result] = entry.results;

		assert.equal(isValidDriverRaceResults({ ...entry, slug: "" }), false);
		assert.equal(isValidDriverRaceResults({ ...entry, results: [{ ...result, result: "DNF" }] }), false);
		assert.equal(isValidDriverRaceResults({ ...entry, results: [{ ...result, points: -1 }] }), false);
		assert.equal(isValidDriverRaceResults({ ...entry, results: [{ ...result, team: null }] }), false);
		assert.equal(isValidDriverRaceResults({ ...entry, results: [{ ...result, grid: undefined }] }), false);
	});
});

describe("alignRaceResults", () => {
	it("gives each round the driver's Race result, null where they were not entered", () => {
		assert.deepEqual(alignRaceResults([1, 2, 3], [{ round: 3, result: "R", points: 0 }, { round: 1, result: "1", points: 25 }]), [
			{ result: "1", points: 25 },
			null,
			{ result: "R", points: 0 }
		]);
	});
});
