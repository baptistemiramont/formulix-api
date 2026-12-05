const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { readRaceResults, isValidDriverRaceResults, alignRaceResults, listTeammateDuels, readCareerProgression } = require("./results.js");
const { listTeamNames } = require("./teams.js");

const TEAM_NAMES = listTeamNames([
	{ name: "Ferrari", slug: "ferrari", jolpicaIds: ["ferrari"], yearOfStart: 1950, yearOfEnd: null, formerNames: [] },
	{ name: "Mercedes", slug: "mercedes", jolpicaIds: ["mercedes"], yearOfStart: 1954, yearOfEnd: null, formerNames: [] }
]);

/**
 * Builds a race as Jolpica returns it for a single driver
 * @param {string} season - The season
 * @param {string} round - The round
 * @param {object[]} results - The driver's results, each a position, points and a constructor, then the grid slot and the laps covered
 * @returns {object} The race
 */
function race(season, round, results) {
	return {
		season,
		round,
		Results: results.map(([positionText, points, constructorId, grid = "1", laps = "50"]) => ({ positionText, points, grid, laps, Constructor: { constructorId, name: constructorId } }))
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

	it("reads a withdrawal after a lap covered as a Retirement, one before the start as a withdrawal", () => {
		const results = readRaceResults([race("1976", "16", [["W", "0", "ferrari", "3", "2"]]), race("1977", "1", [["W", "0", "ferrari", "0", "0"]])], TEAM_NAMES);

		assert.deepEqual(results.map(({ result }) => result), ["R", "W"]);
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

/**
 * Builds a car of a team at a Grand Prix, as the driver's page reads it
 * @param {string} slug - The driver's slug
 * @param {number} round - The round, in 2026
 * @param {string} result - The result, as readResult reads it
 * @param {number} grid - The place on the grid, 0 from the pit lane
 * @param {number} [points] - The points scored
 * @returns {object} The car
 */
function car(slug, round, result, grid, points = 0) {
	return {
		season: 2026,
		round,
		result,
		points,
		grid,
		teamName: "Ferrari",
		teamSlug: "ferrari",
		driver: { firstName: slug, lastName: slug, slug }
	};
}

describe("listTeammateDuels", () => {
	it("counts who finished and started ahead, and the points each scored together", () => {
		const [duel] = listTeammateDuels([
			car("hamilton", 1, "1", 2, 25), car("leclerc", 1, "3", 1, 15),
			car("hamilton", 2, "R", 3), car("leclerc", 2, "5", 4, 10)
		], "hamilton");

		assert.deepEqual(duel, {
			season: 2026,
			teammate: { firstName: "leclerc", lastName: "leclerc", slug: "leclerc" },
			team: { name: "Ferrari", slug: "ferrari" },
			grandsPrix: 2,
			race: { ahead: 1, behind: 1 },
			grid: { ahead: 1, behind: 1 },
			points: { driver: 25, teammate: 25 }
		});
	});

	it("counts two Retirements for neither and puts a disqualification behind a Retirement", () => {
		const [duel] = listTeammateDuels([
			car("hamilton", 1, "R", 1), car("leclerc", 1, "R", 2),
			car("hamilton", 2, "R", 1), car("leclerc", 2, "D", 2),
			car("hamilton", 3, "10", 1), car("leclerc", 3, "N", 2)
		], "hamilton");

		assert.deepEqual(duel.race, { ahead: 2, behind: 0 });
		assert.equal(duel.grandsPrix, 3);
	});

	it("puts a start from the pit lane behind the whole grid", () => {
		const [duel] = listTeammateDuels([car("hamilton", 1, "4", 0), car("leclerc", 1, "5", 20)], "hamilton");

		assert.deepEqual(duel.grid, { ahead: 0, behind: 1 });
	});

	it("gives no Teammate at a Grand Prix where the team ran more than two cars, nor where either did not start", () => {
		assert.deepEqual(listTeammateDuels([
			car("fangio", 1, "1", 1), car("moss", 1, "2", 2), car("musso", 1, "R", 3),
			car("fangio", 2, "1", 1), car("moss", 2, "W", 0)
		], "fangio"), []);
	});

	it("keeps a duel per Teammate, the latest season first, the Teammate of the most Grands Prix first", () => {
		const duels = listTeammateDuels([
			car("tsunoda", 1, "10", 10), car("verstappen", 1, "1", 1),
			car("tsunoda", 2, "12", 12), car("lawson", 2, "11", 11),
			car("tsunoda", 3, "9", 9), car("lawson", 3, "11", 11),
			{ ...car("tsunoda", 1, "8", 8), season: 2025 }, { ...car("hadjar", 1, "9", 9), season: 2025 }
		], "tsunoda");

		assert.deepEqual(duels.map(({ season, teammate, grandsPrix }) => [season, teammate.slug, grandsPrix]), [
			[2026, "lawson", 2],
			[2026, "verstappen", 1],
			[2025, "hadjar", 1]
		]);
	});

	it("leaves a result without grid out of the grid's duel", () => {
		const [duel] = listTeammateDuels([{ ...car("hamilton", 1, "1", 1), grid: null }, car("leclerc", 1, "2", 2)], "hamilton");

		assert.deepEqual(duel.grid, { ahead: 0, behind: 0 });
		assert.deepEqual(duel.race, { ahead: 1, behind: 0 });
	});
});

describe("readCareerProgression", () => {
	const result = (season, round, place) => ({ season, round, result: place });

	it("adds up wins and Podiums GP start after GP start, in season order", () => {
		assert.deepEqual(readCareerProgression([result(2008, 1, "1"), result(2007, 2, "3"), result(2007, 1, "R"), result(2008, 2, "2")]), {
			wins: [0, 0, 1, 1],
			podiums: [0, 1, 2, 3],
			seasons: [{ season: 2007, start: 1 }, { season: 2008, start: 3 }]
		});
	});

	it("leaves out the Grands Prix the driver did not start", () => {
		const progression = readCareerProgression([result(1960, 1, "W"), result(1960, 2, "F"), result(1961, 1, "1")]);

		assert.deepEqual(progression.wins, [1]);
		assert.deepEqual(progression.seasons, [{ season: 1961, start: 1 }]);
	});

	it("gives an empty progression to a driver without a start", () => {
		assert.deepEqual(readCareerProgression([]), { wins: [], podiums: [], seasons: [] });
	});
});

describe("Race results of data/", () => {
	// As a refresh writes them: each driver's Race results tell the GP starts and Retirements of their Figures
	const drivers = require("../data/drivers.json");
	const resultsBySlug = new Map(require("../data/race-results.json").map(({ slug, results }) => [slug, results]));

	it("give every driver a Career progression as long as their GP starts", () => {
		const differing = drivers.filter(({ slug, gpStarts }) => readCareerProgression(resultsBySlug.get(slug) ?? []).wins.length !== gpStarts);

		assert.deepEqual(differing.map(({ slug }) => slug), []);
	});

	// A driver written by hand before their first GP start has no Race result yet
	it("give every driver as many Retirements as their Figures", () => {
		const differing = drivers.filter(({ slug, retirements = 0 }) => (resultsBySlug.get(slug) ?? []).filter(({ result }) => result === "R").length !== retirements);

		assert.deepEqual(differing.map(({ slug }) => slug), []);
	});
});
