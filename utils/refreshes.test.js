const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { listSentRounds, planConstructorsStandingsRefresh, planDriversRefresh, toRaceResultRows, toStandingRows } = require("./refreshes.js");

// A driver as the drivers' refresh sends them, with the image of the Portrait the API names for them
const VERGNE = {
	slug: "jean-eric-vergne",
	firstName: "Jean-Éric",
	lastName: "Vergne",
	nationality: "France",
	currentTeam: "toro-rosso",
	teamNames: ["toro-rosso"],
	podiums: 0,
	gpStarts: 58,
	worldTitles: 0,
	fastestLaps: 0,
	retirements: 13,
	bestFinish: { position: 6, count: 2 },
	firsts: { start: null, podium: null },
	recentForm: null,
	raceNumber: 25,
	code: "VER",
	dateOfBirth: "1990-04-25",
	wikipediaUrl: "https://en.wikipedia.org/wiki/Jean-%C3%89ric_Vergne",
	portrait: "jean-eric-vergne.webp"
};

const TEAM_IDS = new Map([["toro-rosso", 8], ["red-bull", 9]]);
const TEAM_NAME_IDS = new Map([["toro-rosso", 21], ["red-bull", 22]]);

/**
 * Holds a driver as the API does once a refresh sent them
 * @param {object} driver - The driver, as the refresh sent them
 * @returns {object} The driver as the API holds them, with their Current team's slug
 */
function holdDriver(driver) {
	const knownDriver = structuredClone(driver);

	delete knownDriver.teamNames;

	return knownDriver;
}

describe("planDriversRefresh", () => {
	it("creates a driver the API does not hold yet, with their Current team", () => {
		const { created, updated, unchanged } = planDriversRefresh([VERGNE], [], TEAM_IDS, TEAM_NAME_IDS);

		assert.deepEqual(created.map(({ slug }) => slug), ["jean-eric-vergne"]);
		assert.equal(created[0].fields.currentTeamId, 8);
		assert.equal(created[0].fields.portrait, "jean-eric-vergne.webp");
		assert.deepEqual([updated, unchanged], [[], []]);
	});

	it("leaves a driver unchanged when the refresh sends what the API holds", () => {
		const { created, updated, unchanged } = planDriversRefresh([VERGNE], [holdDriver(VERGNE)], TEAM_IDS, TEAM_NAME_IDS);

		assert.deepEqual([created, updated, unchanged], [[], [], ["jean-eric-vergne"]]);
	});

	it("tells each change of a driver it holds, their Current team by its slug", () => {
		const before = { ...holdDriver(VERGNE), retirements: 12, bestFinish: { position: 8, count: 1 } };
		const { updated } = planDriversRefresh([{ ...VERGNE, currentTeam: "red-bull" }], [before], TEAM_IDS, TEAM_NAME_IDS);

		assert.deepEqual(updated.map(({ slug, changes }) => ({ slug, changes })), [{
			slug: "jean-eric-vergne",
			changes: {
				retirements: [12, 13],
				bestFinish: [{ position: 8, count: 1 }, { position: 6, count: 2 }],
				currentTeam: ["toro-rosso", "red-bull"]
			}
		}]);
		assert.equal(updated[0].fields.currentTeamId, 9);
	});

	it("leaves a driver without a Current team the API does not hold, and reports it", () => {
		const { updated, unknownTeams } = planDriversRefresh([{ ...VERGNE, currentTeam: "andretti" }], [holdDriver(VERGNE)], TEAM_IDS, TEAM_NAME_IDS);

		assert.deepEqual(updated[0].changes, { currentTeam: ["toro-rosso", null] });
		assert.equal(updated[0].fields.currentTeamId, null);
		assert.deepEqual(unknownTeams, ["andretti"]);
	});

	it("links each driver to the Team names they raced under, an unknown name reported once", () => {
		const albon = { ...VERGNE, slug: "alexander-albon", currentTeam: "virgin", teamNames: ["toro-rosso", "red-bull"] };
		const kvyat = { ...VERGNE, slug: "daniil-kvyat", currentTeam: null, teamNames: ["red-bull", "virgin", "toro-rosso"] };
		const { teamNameLinks, unknownTeams } = planDriversRefresh([albon, kvyat], [], TEAM_IDS, TEAM_NAME_IDS);

		assert.deepEqual(teamNameLinks, [
			{ slug: "alexander-albon", teamNameId: 21 },
			{ slug: "alexander-albon", teamNameId: 22 },
			{ slug: "daniil-kvyat", teamNameId: 22 },
			{ slug: "daniil-kvyat", teamNameId: 21 }
		]);
		assert.deepEqual(unknownTeams, ["virgin"]);
	});
});

describe("toStandingRows", () => {
	it("gives each standing the id of its driver or team, and reports the ones the API does not hold", () => {
		const items = [
			{ slug: "lewis-hamilton", standings: [{ season: 2007, position: 2 }, { season: 2008, position: 1 }] },
			{ slug: "nyck-de-vries", standings: [{ season: 2022, position: 21 }] },
			{ slug: "kimi-antonelli", standings: [] }
		];
		const ids = new Map([["lewis-hamilton", 1], ["kimi-antonelli", 2]]);

		assert.deepEqual(toStandingRows(items, ids, "driverId"), {
			rows: [{ season: 2007, position: 2, driverId: 1 }, { season: 2008, position: 1, driverId: 1 }],
			unknown: ["nyck-de-vries"]
		});
	});
});

describe("toRaceResultRows", () => {
	it("gives each Race result its driver's id and its team by name and slug", () => {
		const result = { season: 2026, round: 1, result: "1", points: 25, grid: 2, team: { name: "Mercedes", slug: "mercedes" } };
		const drivers = [{ slug: "kimi-antonelli", results: [result] }, { slug: "arvid-lindblad", results: [{ ...result, result: "R" }] }];

		assert.deepEqual(toRaceResultRows(drivers, new Map([["kimi-antonelli", 7]])), {
			rows: [{ driverId: 7, season: 2026, round: 1, result: "1", points: 25, grid: 2, teamName: "Mercedes", teamSlug: "mercedes" }],
			unknown: ["arvid-lindblad"]
		});
	});
});

describe("listSentRounds", () => {
	it("lists each round sent once, the rounds a refresh replaces", () => {
		const items = [
			{ slug: "lando-norris", standings: [{ season: 2026, round: 23, position: 2 }, { season: 2026, round: 24, position: 1 }] },
			{ slug: "oscar-piastri", standings: [{ season: 2026, round: 24, position: 3 }] },
			{ slug: "franco-colapinto", standings: [] }
		];

		assert.deepEqual(listSentRounds(items), [{ season: 2026, round: 23 }, { season: 2026, round: 24 }]);
	});

	it("lists no round when nothing is sent, so that nothing is replaced", () => {
		assert.deepEqual(listSentRounds([]), []);
	});
});

describe("planConstructorsStandingsRefresh", () => {
	const title = (season) => ({ season, position: 1, isFinal: true, isClinched: false });
	const known = [{ id: 1, slug: "brawn", constructorsTitles: 0 }, { id: 2, slug: "ferrari", constructorsTitles: 1 }];

	it("recounts the Constructors' titles of each team the API holds, reporting the ones that changed", () => {
		const teams = [
			{ slug: "brawn", standings: [title(2009)] },
			{ slug: "ferrari", standings: [title(2007), { season: 2008, position: 1, isFinal: false, isClinched: false }] },
			{ slug: "manor", standings: [{ season: 2016, position: 11, isFinal: true, isClinched: false }] }
		];
		const { titles, unknown } = planConstructorsStandingsRefresh(teams, known);

		assert.deepEqual(titles, [{ slug: "brawn", constructorsTitles: [0, 1] }]);
		assert.deepEqual(unknown, ["manor"]);
	});

	it("gives each Constructors' standing its team's id", () => {
		const { rows } = planConstructorsStandingsRefresh([{ slug: "ferrari", standings: [title(2007)] }], known);

		assert.deepEqual(rows, [{ ...title(2007), teamId: 2 }]);
	});
});
