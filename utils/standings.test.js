const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildStandings, isConstructorsTitle, countConstructorsTitles, isValidTeamStandings } = require("./standings.js");

const TEAMS = [
	{
		name: "Mercedes",
		slug: "mercedes",
		jolpicaIds: ["mercedes"],
		yearOfStart: 1970,
		yearOfEnd: null,
		formerNames: [
			{ name: "Tyrrell Racing", slug: "tyrrell-racing", jolpicaIds: ["tyrrell"], yearOfStart: 1970, yearOfEnd: 1998 },
			{ name: "Brawn GP", slug: "brawn-gp", jolpicaIds: ["brawn"], yearOfStart: 2009, yearOfEnd: 2009 }
		]
	},
	{
		name: "McLaren",
		slug: "mclaren",
		jolpicaIds: ["mclaren", "mclaren-ford", "mclaren-brm"],
		yearOfStart: 1966,
		yearOfEnd: null,
		formerNames: []
	},
	{
		name: "Cadillac",
		slug: "cadillac",
		jolpicaIds: ["cadillac"],
		yearOfStart: 2026,
		yearOfEnd: null,
		formerNames: []
	}
];

/**
 * Builds a constructor standing as Jolpica returns it
 * @param {string} constructorId - The constructor's Jolpica id
 * @param {string} positionText - The position, "-" when unclassified or "E" when excluded
 * @param {string} points - The points
 * @param {string} wins - The wins
 * @returns {object} The constructor standing
 */
function standing(constructorId, positionText, points = "0", wins = "0") {
	return { positionText, points, wins, Constructor: { constructorId, name: constructorId } };
}

/**
 * Builds a team's standing as buildStandings returns it
 * @param {number} season - The season
 * @param {number|null} position - The position, null when unclassified
 * @param {boolean} isFinal - Whether the season is over
 * @returns {object} The standing
 */
function teamStanding(season, position, isFinal = true) {
	return { season, position, points: 0, wins: 0, isExcluded: false, isFinal };
}

describe("buildStandings", () => {
	const standingsLists = [
		{ season: "2009", ConstructorStandings: [standing("brawn", "1", "172", "8"), standing("mclaren", "3", "71", "2")] },
		{ season: "1968", ConstructorStandings: [standing("mclaren-brm", "10", "3"), standing("mclaren-ford", "2", "49", "3"), standing("mclaren", "-")] },
		{ season: "1996", ConstructorStandings: [standing("tyrrell", "8", "5"), standing("minardi", "-")] },
		{ season: "2007", ConstructorStandings: [standing("mclaren", "E", "0", "8")] },
		{ season: "2026", ConstructorStandings: [standing("mercedes", "1", "538.5", "11"), standing("cadillac", "11")] }
	];
	const built = buildStandings({ standingsLists, teams: TEAMS, runningSeason: 2026 });
	const [mercedes, mclaren, cadillac] = built;

	it("follows a team through every name it raced under, in season order", () => {
		assert.deepEqual(mercedes.standings.map(({ season, position }) => [season, position]), [[1996, 8], [2009, 1], [2026, 1]]);
	});

	it("reads the points and wins", () => {
		assert.deepEqual(mercedes.standings.at(-1), { season: 2026, position: 1, points: 538.5, wins: 11, isExcluded: false, isFinal: false });
	});

	it("keeps the best ranked of the constructors a team entered in a season", () => {
		assert.deepEqual(mclaren.standings.find(({ season }) => season === 1968), { season: 1968, position: 2, points: 49, wins: 3, isExcluded: false, isFinal: true });
	});

	it("leaves an excluded team unclassified, its wins kept", () => {
		assert.deepEqual(mclaren.standings.find(({ season }) => season === 2007), { season: 2007, position: null, points: 0, wins: 8, isExcluded: true, isFinal: true });
	});

	it("leaves out a constructor Formulix does not follow", () => {
		const seasonsOf1996 = built.map(({ slug, standings }) => [slug, standings.filter(({ season }) => season === 1996).length]);

		assert.deepEqual(seasonsOf1996, [["mercedes", 1], ["mclaren", 0], ["cadillac", 0]]);
	});

	it("keeps a team without a point in a running season", () => {
		assert.deepEqual(cadillac.standings, [{ season: 2026, position: 11, points: 0, wins: 0, isExcluded: false, isFinal: false }]);
	});
});

describe("isConstructorsTitle", () => {
	it("counts the first place of a finished season", () => {
		assert.equal(isConstructorsTitle(teamStanding(2009, 1)), true);
	});

	it("leaves out the leader of the running season", () => {
		assert.equal(isConstructorsTitle(teamStanding(2026, 1, false)), false);
	});

	it("leaves out any other place", () => {
		assert.equal(isConstructorsTitle(teamStanding(1968, 2)), false);
		assert.equal(isConstructorsTitle(teamStanding(2007, null)), false);
	});
});

describe("countConstructorsTitles", () => {
	it("counts the titles won under every name", () => {
		assert.equal(countConstructorsTitles([teamStanding(1971, 1), teamStanding(2009, 1), teamStanding(2014, 1), teamStanding(2026, 1, false)]), 3);
	});

	it("counts none without any standing", () => {
		assert.equal(countConstructorsTitles([]), 0);
	});
});

describe("isValidTeamStandings", () => {
	it("accepts standings as buildStandings returns them", () => {
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [teamStanding(1971, 1), teamStanding(2007, null)] }), true);
	});

	it("accepts a team without any standing", () => {
		assert.equal(isValidTeamStandings({ slug: "cadillac", standings: [] }), true);
	});

	it("rejects a team without slug", () => {
		assert.equal(isValidTeamStandings({ slug: "", standings: [] }), false);
	});

	it("rejects a position that is not a place", () => {
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [{ ...teamStanding(1971, 1), position: 0 }] }), false);
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [{ ...teamStanding(1971, 1), position: "1" }] }), false);
	});

	it("rejects negative points or wins", () => {
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [{ ...teamStanding(1971, 1), points: -1 }] }), false);
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [{ ...teamStanding(1971, 1), wins: 1.5 }] }), false);
	});

	it("rejects two standings for the same season", () => {
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [teamStanding(1971, 1), teamStanding(1971, 2)] }), false);
	});
});
