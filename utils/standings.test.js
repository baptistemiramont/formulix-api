const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildConstructorsStandings, buildDriverStandings, countPointsAtStake, buildTeamRoundStandings, buildDriverRoundStandings, findLastRound, mergeRoundStandings, alignRoundStandings, compareStandings, findTeamSeasons, isTitle, countTitles, isValidTeamStandings, isValidDriverStandings, isValidRoundStandings } = require("./standings.js");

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
 * Builds a driver standing as Jolpica returns it
 * @param {string} driverId - The driver's Jolpica id
 * @param {string} positionText - The position, "D" when disqualified from the championship
 * @param {string[]} constructorIds - The constructors the driver raced for, in the order Jolpica lists them
 * @param {string} points - The points
 * @param {string} wins - The wins
 * @returns {object} The driver standing
 */
function driverStanding(driverId, positionText, constructorIds, points = "0", wins = "0") {
	return {
		positionText,
		points,
		wins,
		Driver: { driverId },
		Constructors: constructorIds.map((constructorId) => ({ constructorId, name: constructorId }))
	};
}

/**
 * Builds a team's standing as buildConstructorsStandings returns it
 * @param {number} season - The season
 * @param {number|null} position - The position, null when unclassified
 * @param {boolean} isFinal - Whether the season is over
 * @returns {object} The standing
 */
function teamStanding(season, position, isFinal = true) {
	return { season, position, points: 0, wins: 0, isExcluded: false, isFinal, isClinched: false };
}

describe("buildConstructorsStandings", () => {
	const standingsLists = [
		{ season: "2009", ConstructorStandings: [standing("brawn", "1", "172", "8"), standing("mclaren", "3", "71", "2")] },
		{ season: "1968", ConstructorStandings: [standing("mclaren-brm", "10", "3"), standing("mclaren-ford", "2", "49", "3"), standing("mclaren", "-")] },
		{ season: "1996", ConstructorStandings: [standing("tyrrell", "8", "5"), standing("minardi", "-")] },
		{ season: "2007", ConstructorStandings: [standing("mclaren", "E", "0", "8")] },
		{ season: "2026", ConstructorStandings: [standing("mercedes", "1", "538.5", "11"), standing("cadillac", "11")] }
	];
	const built = buildConstructorsStandings({ standingsLists, teams: TEAMS, runningSeason: 2026 });
	const [mercedes, mclaren, cadillac] = built;

	it("follows a team through every name it raced under, in season order", () => {
		assert.deepEqual(mercedes.standings.map(({ season, position }) => [season, position]), [[1996, 8], [2009, 1], [2026, 1]]);
	});

	it("reads the points and wins", () => {
		assert.deepEqual(mercedes.standings.at(-1), { season: 2026, position: 1, points: 538.5, wins: 11, isExcluded: false, isFinal: false, isClinched: false });
	});

	it("keeps the best ranked of the constructors a team entered in a season", () => {
		assert.deepEqual(mclaren.standings.find(({ season }) => season === 1968), { season: 1968, position: 2, points: 49, wins: 3, isExcluded: false, isFinal: true, isClinched: false });
	});

	it("leaves an excluded team unclassified, its wins kept", () => {
		assert.deepEqual(mclaren.standings.find(({ season }) => season === 2007), { season: 2007, position: null, points: 0, wins: 8, isExcluded: true, isFinal: true, isClinched: false });
	});

	it("leaves out a constructor Formulix does not follow", () => {
		const seasonsOf1996 = built.map(({ slug, standings }) => [slug, standings.filter(({ season }) => season === 1996).length]);

		assert.deepEqual(seasonsOf1996, [["mercedes", 1], ["mclaren", 0], ["cadillac", 0]]);
	});

	it("keeps a team without a point in a running season", () => {
		assert.deepEqual(cadillac.standings, [{ season: 2026, position: 11, points: 0, wins: 0, isExcluded: false, isFinal: false, isClinched: false }]);
	});

	describe("a running season's leader", () => {
		const running = [{ season: "2026", ConstructorStandings: [standing("mercedes", "1", "630", "13"), standing("mclaren", "2", "504", "4")] }];
		const isClinched = (pointsAtStake) => buildConstructorsStandings({ standingsLists: running, teams: TEAMS, runningSeason: 2026, pointsAtStake })
			.map(({ slug, standings: [only] }) => [slug, only?.isClinched]);

		it("holds the title once their lead is greater than the Points at stake", () => {
			assert.deepEqual(isClinched(125), [["mercedes", true], ["mclaren", false], ["cadillac", undefined]]);
		});

		it("does not hold it while the Points at stake cover their lead, or match it", () => {
			assert.deepEqual(isClinched(172), [["mercedes", false], ["mclaren", false], ["cadillac", undefined]]);
			assert.deepEqual(isClinched(126), [["mercedes", false], ["mclaren", false], ["cadillac", undefined]]);
		});

		it("does not hold it without Points at stake known", () => {
			assert.equal(buildConstructorsStandings({ standingsLists: running, teams: TEAMS, runningSeason: 2026 })[0].standings[0].isClinched, false);
		});
	});
});

describe("buildDriverStandings", () => {
	const teams = [
		...TEAMS,
		{
			name: "Racing Bulls",
			slug: "rb",
			jolpicaIds: ["rb"],
			yearOfStart: 2006,
			yearOfEnd: null,
			formerNames: [{ name: "Toro Rosso", slug: "toro-rosso", jolpicaIds: ["toro_rosso"], yearOfStart: 2006, yearOfEnd: 2019 }]
		},
		{ name: "Red Bull Racing", slug: "red-bull", jolpicaIds: ["red_bull"], yearOfStart: 2005, yearOfEnd: null, formerNames: [] }
	];
	const drivers = [
		{ slug: "lewis-hamilton", jolpicaId: "hamilton" },
		{ slug: "pierre-gasly", jolpicaId: "gasly" }
	];
	const standingsLists = [
		{ season: "2026", DriverStandings: [driverStanding("hamilton", "3", ["ferrari"], "180", "1")] },
		{ season: "2008", DriverStandings: [driverStanding("hamilton", "1", ["mclaren"], "98", "5")] },
		{ season: "2019", DriverStandings: [driverStanding("gasly", "7", ["red_bull", "toro_rosso"], "95")] }
	];
	const [hamilton, gasly] = buildDriverStandings({ standingsLists, drivers, teams, runningSeason: 2026 });

	it("reads each driver's standings, in season order", () => {
		assert.deepEqual(hamilton.standings.map(({ season, position, isFinal }) => [season, position, isFinal]), [[2008, 1, true], [2026, 3, false]]);
	});

	it("names the team of each season, without slug when Formulix does not follow it", () => {
		assert.deepEqual(hamilton.standings.map(({ teams }) => teams), [[{ name: "McLaren", slug: "mclaren" }], [{ name: "ferrari", slug: null }]]);
	});

	it("keeps the teams of a season in the order the driver raced for them", () => {
		assert.deepEqual(gasly.standings[0], {
			season: 2019,
			position: 7,
			points: 95,
			wins: 0,
			isExcluded: false,
			isFinal: true,
			isClinched: false,
			teams: [{ name: "Red Bull Racing", slug: "red-bull" }, { name: "Toro Rosso", slug: "rb" }]
		});
	});

	it("leaves out a season the driver did not race", () => {
		assert.deepEqual(gasly.standings.map(({ season }) => season), [2019]);
	});

	it("leaves a driver disqualified from the championship unclassified", () => {
		const lists = [{ season: "1997", DriverStandings: [driverStanding("hamilton", "D", ["mclaren"], "78", "5")] }];
		const [driver] = buildDriverStandings({ standingsLists: lists, drivers: drivers.slice(0, 1), teams, runningSeason: null });

		assert.deepEqual(driver.standings.map(({ position, isExcluded }) => [position, isExcluded]), [[null, true]]);
	});

	it("gives the title to a running season's leader the Points at stake can no longer catch", () => {
		const lists = [{
			season: "2026",
			DriverStandings: [driverStanding("antonelli", "1", ["mercedes"], "380", "9"), driverStanding("max_verstappen", "2", ["red_bull"], "261", "3")]
		}];
		const contenders = [{ slug: "kimi-antonelli", jolpicaId: "antonelli" }, { slug: "max-verstappen", jolpicaId: "max_verstappen" }];
		const isClinched = (pointsAtStake) => buildDriverStandings({ standingsLists: lists, drivers: contenders, teams, runningSeason: 2026, pointsAtStake })
			.map(({ standings: [only] }) => only.isClinched);

		assert.deepEqual(isClinched(100), [true, false]);
		assert.deepEqual(isClinched(119), [false, false]);
	});
});

describe("countPointsAtStake", () => {
	const races = [{ round: "18" }, { round: "19", Sprint: {} }, { round: "20", Sprint: {} }, { round: "21" }, { round: "22" }];
	const driverPoints = { GRAND_PRIX: 25, SPRINT: 8 };

	it("counts every Grand Prix and sprint after the last round raced", () => {
		assert.equal(countPointsAtStake(races, 19, driverPoints), 25 + 8 + 25 + 25);
	});

	it("counts none once the last round is raced", () => {
		assert.equal(countPointsAtStake(races, 22, driverPoints), 0);
	});
});

describe("buildTeamRoundStandings", () => {
	const standingsLists = [
		{ season: "2009", round: "2", ConstructorStandings: [standing("brawn", "1", "30"), standing("mclaren", "6", "4")] },
		{ season: "2009", round: "1", ConstructorStandings: [standing("brawn", "1", "18"), standing("mclaren", "-")] },
		{ season: "1968", round: "3", ConstructorStandings: [standing("mclaren-brm", "9", "1"), standing("mclaren-ford", "4", "10")] },
		{ season: "2007", round: "1", ConstructorStandings: [standing("mclaren", "E")] }
	];
	const [mercedes, mclaren, cadillac] = buildTeamRoundStandings({ standingsLists, teams: TEAMS });

	it("follows a team through its names, round after round", () => {
		assert.deepEqual(mercedes.standings, [
			{ season: 2009, round: 1, position: 1, points: 18 },
			{ season: 2009, round: 2, position: 1, points: 30 }
		]);
	});

	it("keeps the best ranked of the constructors a team entered, and an unclassified team", () => {
		assert.deepEqual(mclaren.standings.map(({ season, round, position }) => [season, round, position]), [[1968, 3, 4], [2007, 1, null], [2009, 1, null], [2009, 2, 6]]);
	});

	it("keeps a team that did not race yet without standings", () => {
		assert.deepEqual(cadillac.standings, []);
	});
});

describe("buildDriverRoundStandings", () => {
	const drivers = [
		{ slug: "lewis-hamilton", jolpicaId: "hamilton" },
		{ slug: "pierre-gasly", jolpicaId: "gasly" }
	];
	const standingsLists = [
		{ season: "2026", round: "2", DriverStandings: [driverStanding("gasly", "8", ["alpine"], "6"), driverStanding("hamilton", "2", ["ferrari"], "33")] },
		{ season: "2026", round: "1", DriverStandings: [driverStanding("hamilton", "1", ["ferrari"], "25"), driverStanding("lindblad", "11", ["rb"])] }
	];
	const built = buildDriverRoundStandings({ standingsLists, drivers });

	it("reads each driver's standings in round order, drivers in the order of their first one", () => {
		assert.deepEqual(built, [
			{ slug: "lewis-hamilton", standings: [{ season: 2026, round: 1, position: 1, points: 25 }, { season: 2026, round: 2, position: 2, points: 33 }] },
			{ slug: "pierre-gasly", standings: [{ season: 2026, round: 2, position: 8, points: 6 }] }
		]);
	});
});

describe("findLastRound", () => {
	it("finds the latest round of the latest season", () => {
		const items = [
			{ slug: "lewis-hamilton", standings: [{ season: 2025, round: 24 }, { season: 2026, round: 3 }] },
			{ slug: "pierre-gasly", standings: [{ season: 2026, round: 2 }] }
		];

		assert.deepEqual(findLastRound(items), { season: 2026, round: 3 });
	});

	it("answers null without any standing", () => {
		assert.equal(findLastRound([{ slug: "cadillac", standings: [] }]), null);
	});
});

describe("mergeRoundStandings", () => {
	it("keeps the snapshot's rounds before the refreshed ones and takes the refreshed ones from there", () => {
		const snapshot = [
			{ slug: "lewis-hamilton", standings: [{ season: 2026, round: 18, position: 3, points: 241 }, { season: 2026, round: 19, position: 4, points: 250 }] },
			{ slug: "nino-farina", standings: [{ season: 1950, round: 7, position: 1, points: 30 }] }
		];
		const refreshed = [
			{ slug: "lewis-hamilton", standings: [{ season: 2026, round: 19, position: 3, points: 259 }, { season: 2026, round: 20, position: 3, points: 274 }] },
			{ slug: "ryo-hirakawa", standings: [{ season: 2026, round: 19, position: 21, points: 0 }] }
		];

		assert.deepEqual(mergeRoundStandings(snapshot, refreshed, { season: 2026, round: 19 }), [
			{
				slug: "lewis-hamilton",
				standings: [
					{ season: 2026, round: 18, position: 3, points: 241 },
					{ season: 2026, round: 19, position: 3, points: 259 },
					{ season: 2026, round: 20, position: 3, points: 274 }
				]
			},
			{ slug: "nino-farina", standings: [{ season: 1950, round: 7, position: 1, points: 30 }] },
			{ slug: "ryo-hirakawa", standings: [{ season: 2026, round: 19, position: 21, points: 0 }] }
		]);
	});

	it("leaves out a driver or team whose only standings the refresh no longer gives", () => {
		const snapshot = [{ slug: "ryo-hirakawa", standings: [{ season: 2026, round: 19, position: 21, points: 0 }] }];

		assert.deepEqual(mergeRoundStandings(snapshot, [], { season: 2026, round: 19 }), []);
	});
});

describe("alignRoundStandings", () => {
	it("gives a standing for each round, null before the first one raced", () => {
		const standings = [{ round: 3, position: 12, points: 0 }, { round: 2, position: 14, points: 0 }];

		assert.deepEqual(alignRoundStandings([1, 2, 3], standings), [null, { position: 14, points: 0 }, { position: 12, points: 0 }]);
	});
});

describe("compareStandings", () => {
	const ranked = (position, points) => ({ position, points });

	it("orders the standings by position", () => {
		assert.deepEqual([ranked(3, 199), ranked(1, 302), ranked(2, 236)].sort(compareStandings), [ranked(1, 302), ranked(2, 236), ranked(3, 199)]);
	});

	it("puts the unclassified ones below the last one ranked, whatever their points", () => {
		// Schumacher kept his 78 points of 1997 once disqualified from the championship
		assert.deepEqual([ranked(null, 78), ranked(22, 0)].sort(compareStandings), [ranked(22, 0), ranked(null, 78)]);
	});

	it("orders the unclassified ones by points", () => {
		assert.deepEqual([ranked(null, 0), ranked(null, 78)].sort(compareStandings), [ranked(null, 78), ranked(null, 0)]);
	});
});

describe("findTeamSeasons", () => {
	const standings = [
		{ driverId: 1, season: 2019, teams: [{ name: "Red Bull Racing", slug: "red-bull" }, { name: "Toro Rosso", slug: "rb" }] },
		{ driverId: 1, season: 2020, teams: [{ name: "AlphaTauri", slug: "rb" }] },
		{ driverId: 1, season: 2017, teams: [{ name: "Toro Rosso", slug: "rb" }] },
		{ driverId: 2, season: 2026, teams: [{ name: "Ferrari", slug: "ferrari" }] }
	];

	it("spans a driver's seasons with the team, its former names included", () => {
		assert.deepEqual(findTeamSeasons(standings, "rb").get(1), { firstSeason: 2017, lastSeason: 2020 });
	});

	it("counts a season the driver left the team in", () => {
		assert.deepEqual(findTeamSeasons(standings, "red-bull").get(1), { firstSeason: 2019, lastSeason: 2019 });
	});

	it("leaves out a driver who never raced for the team", () => {
		assert.equal(findTeamSeasons(standings, "rb").has(2), false);
	});
});

describe("isTitle", () => {
	it("counts the first place of a finished season", () => {
		assert.equal(isTitle(teamStanding(2009, 1)), true);
	});

	it("leaves out the leader of the running season", () => {
		assert.equal(isTitle(teamStanding(2026, 1, false)), false);
	});

	it("counts the leader of the running season once the title is clinched", () => {
		assert.equal(isTitle({ ...teamStanding(2026, 1, false), isClinched: true }), true);
	});

	it("leaves out any other place", () => {
		assert.equal(isTitle(teamStanding(1968, 2)), false);
		assert.equal(isTitle(teamStanding(2007, null)), false);
	});
});

describe("countTitles", () => {
	it("counts the titles won under every name", () => {
		assert.equal(countTitles([teamStanding(1971, 1), teamStanding(2009, 1), teamStanding(2014, 1), teamStanding(2026, 1, false)]), 3);
		assert.equal(countTitles([teamStanding(2025, 1), { ...teamStanding(2026, 1, false), isClinched: true }]), 2);
	});

	it("counts none without any standing", () => {
		assert.equal(countTitles([]), 0);
	});
});

describe("isValidTeamStandings", () => {
	it("accepts standings as buildConstructorsStandings returns them", () => {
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
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [{ ...teamStanding(1971, 1), isClinched: undefined }] }), false);
	});

	it("rejects two standings for the same season", () => {
		assert.equal(isValidTeamStandings({ slug: "mercedes", standings: [teamStanding(1971, 1), teamStanding(1971, 2)] }), false);
	});
});

describe("isValidDriverStandings", () => {
	const driverStandingRow = { ...teamStanding(2019, 7), teams: [{ name: "Red Bull Racing", slug: "red-bull" }, { name: "Toro Rosso", slug: "rb" }] };

	it("accepts standings as buildDriverStandings returns them", () => {
		assert.equal(isValidDriverStandings({ slug: "pierre-gasly", standings: [driverStandingRow] }), true);
	});

	it("accepts a team Formulix does not follow", () => {
		assert.equal(isValidDriverStandings({ slug: "pierre-gasly", standings: [{ ...driverStandingRow, teams: [{ name: "Brabham", slug: null }] }] }), true);
	});

	it("rejects a season without a team", () => {
		assert.equal(isValidDriverStandings({ slug: "pierre-gasly", standings: [{ ...driverStandingRow, teams: [] }] }), false);
		assert.equal(isValidDriverStandings({ slug: "pierre-gasly", standings: [{ ...driverStandingRow, teams: [{ name: "", slug: null }] }] }), false);
	});

	it("rejects a season sent twice", () => {
		assert.equal(isValidDriverStandings({ slug: "pierre-gasly", standings: [driverStandingRow, driverStandingRow] }), false);
	});
});

describe("isValidRoundStandings", () => {
	const valid = { slug: "lewis-hamilton", standings: [{ season: 2026, round: 1, position: 1, points: 25 }, { season: 2026, round: 2, position: null, points: 25 }] };

	it("accepts standings one per round, unclassified ones included", () => {
		assert.equal(isValidRoundStandings(valid), true);
		assert.equal(isValidRoundStandings({ slug: "cadillac", standings: [] }), true);
	});

	it("turns down a round given twice, a round 0 or negative points", () => {
		assert.equal(isValidRoundStandings({ ...valid, standings: [valid.standings[0], valid.standings[0]] }), false);
		assert.equal(isValidRoundStandings({ ...valid, standings: [{ season: 2026, round: 0, position: 1, points: 25 }] }), false);
		assert.equal(isValidRoundStandings({ ...valid, standings: [{ season: 2026, round: 1, position: 1, points: -1 }] }), false);
	});

	it("turns down a missing slug", () => {
		assert.equal(isValidRoundStandings({ standings: [] }), false);
	});
});
