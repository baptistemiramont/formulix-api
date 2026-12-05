const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const {
	countGrandPrixStarts,
	countPodiums,
	computeDriverFigures,
	isValidDriverFigures,
	countFastestLaps,
	countRetirements,
	findBestFinish,
	findFirsts,
	readRecentForm,
	readDriverCareer,
	isValidDriverCareer,
	addFirstWinAndPole,
	isSameValue
} = require("./figures.js");

/**
 * Builds a race as Jolpica returns it for a single driver
 * @param {string} positionText - The classification ("1", "R", "W", "D"...)
 * @param {string} laps - The laps covered
 * @returns {object} The race, with the driver's result only
 */
function race(positionText, laps = "57") {
	return { Results: [{ positionText, laps }] };
}

describe("countGrandPrixStarts", () => {
	it("counts finishes, retirements and disqualifications as starts", () => {
		assert.equal(countGrandPrixStarts([race("1"), race("R", "12"), race("D"), race("N", "40")]), 4);
	});

	it("counts a retirement without a lap covered as a start", () => {
		assert.equal(countGrandPrixStarts([race("R", "0")]), 1);
	});

	it("leaves out a withdrawal before the start", () => {
		assert.equal(countGrandPrixStarts([race("1"), race("W", "0"), race("F", "0")]), 1);
	});

	it("counts a withdrawal during the race as a start", () => {
		assert.equal(countGrandPrixStarts([race("W", "48")]), 1);
	});
});

describe("countPodiums", () => {
	it("counts the top three finishes only", () => {
		assert.equal(countPodiums([race("1"), race("2"), race("3"), race("4"), race("R", "0")]), 3);
	});

	it("leaves out a disqualification from the podium", () => {
		assert.equal(countPodiums([race("D")]), 0);
	});
});

describe("computeDriverFigures", () => {
	it("gathers podiums, GP starts and world titles", () => {
		const races = [race("1"), race("3"), race("W", "0"), race("R", "0")];
		const standings = [
			{ season: 2021, position: 1, isFinal: true },
			{ season: 2022, position: 2, isFinal: true },
			{ season: 2026, position: 1, isFinal: false }
		];

		assert.deepEqual(computeDriverFigures(races, standings), {
			podiums: 2,
			gpStarts: 3,
			worldTitles: 1
		});
	});
});

describe("isValidDriverFigures", () => {
	const figures = { slug: "lando-norris", podiums: 49, gpStarts: 166, worldTitles: 1 };

	it("accepts natural numbers with a slug", () => {
		assert.equal(isValidDriverFigures(figures), true);
	});

	it("refuses a missing slug, a negative or a non-integer figure", () => {
		assert.equal(isValidDriverFigures({ ...figures, slug: "" }), false);
		assert.equal(isValidDriverFigures({ ...figures, podiums: -1 }), false);
		assert.equal(isValidDriverFigures({ ...figures, gpStarts: "166" }), false);
		assert.equal(isValidDriverFigures({ ...figures, worldTitles: undefined }), false);
		assert.equal(isValidDriverFigures(null), false);
	});
});

/**
 * Builds a race as Jolpica returns it for a single driver, with its Grand Prix and circuit
 * @param {number} season - The season
 * @param {number} round - The round
 * @param {string} positionText - The classification ("1", "R", "W", "D"...)
 * @param {object} [details] - The rest of the result, such as laps or FastestLap
 * @returns {object} The race, with the driver's result only
 */
function raced(season, round, positionText, details = {}) {
	return {
		season: String(season),
		round: String(round),
		raceName: `Grand Prix ${round}`,
		Circuit: { circuitId: "red_bull_ring", circuitName: "Red Bull Ring", Location: { lat: "47.2197", long: "14.7647", locality: "Spielberg", country: "Austria" } },
		Results: [{ positionText, laps: "50", ...details }]
	};
}

const fastest = { FastestLap: { rank: "1" } };

describe("countFastestLaps", () => {
	it("counts the races where the driver set the fastest lap, from 2004 on", () => {
		const races = [raced(1959, 1, "1", fastest), raced(2004, 1, "1", fastest), raced(2004, 2, "2", { FastestLap: { rank: "3" } }), raced(2005, 1, "R", fastest)];

		assert.equal(countFastestLaps(races), 2);
	});

	it("counts none for a driver without a Grand Prix since 2004", () => {
		assert.equal(countFastestLaps([raced(1958, 1, "1", fastest), raced(2003, 16, "1")]), null);
		assert.equal(countFastestLaps([raced(2025, 1, "12")]), 0);
	});
});

describe("countRetirements", () => {
	it("counts the starts the driver stopped before the end of", () => {
		assert.equal(countRetirements([raced(2024, 1, "R"), raced(2024, 2, "R", { laps: "0" }), raced(2024, 3, "3")]), 2);
	});

	it("counts neither a disqualification, a car not classified nor a withdrawal", () => {
		assert.equal(countRetirements([raced(2024, 1, "D"), raced(2024, 2, "N"), raced(2024, 3, "W", { laps: "0" }), raced(2024, 4, "E")]), 0);
	});

	it("counts a withdrawal after a lap covered as a Retirement", () => {
		assert.equal(countRetirements([raced(1976, 16, "W", { laps: "2" }), raced(1979, 12, "W", { laps: "4" })]), 2);
	});
});

describe("findBestFinish", () => {
	it("finds the highest place and how many times the driver finished there", () => {
		assert.deepEqual(findBestFinish([raced(2012, 1, "11"), raced(2012, 2, "6"), raced(2013, 1, "6"), raced(2013, 2, "R")]), { position: 6, count: 2 });
	});

	it("reads places as numbers, 10th coming after 9th", () => {
		assert.deepEqual(findBestFinish([raced(2012, 1, "10"), raced(2012, 2, "9")]), { position: 9, count: 1 });
	});

	it("has none for a driver never classified", () => {
		assert.equal(findBestFinish([raced(1950, 1, "R"), raced(1950, 2, "D")]), null);
	});
});

describe("findFirsts", () => {
	it("finds the first GP start and the first Podium, each at its Grand Prix", () => {
		const firsts = findFirsts([raced(2007, 1, "F", { laps: "0" }), raced(2007, 2, "R"), raced(2007, 3, "3"), raced(2007, 4, "1")]);

		assert.deepEqual(firsts.start, { season: 2007, round: 2, name: "Grand Prix 2", circuit: { name: "Red Bull Ring", slug: "red-bull-ring", countryCode: "at" } });
		assert.equal(firsts.podium.round, 3);
	});

	it("has no first Podium for a driver who never finished in the top three", () => {
		assert.equal(findFirsts([raced(2012, 1, "11")]).podium, null);
	});
});

describe("readRecentForm", () => {
	const races = [1, 2, 3, 4, 5, 6].map((round) => raced(2026, round, round === 4 ? "R" : String(round)));

	it("reads the latest five Grands Prix, the oldest first, with their results", () => {
		assert.deepEqual(readRecentForm(races, true).map(({ round, result }) => [round, result]), [[2, "2"], [3, "3"], [4, "R"], [5, "5"], [6, "6"]]);
	});

	it("reads none for a driver without a Current team", () => {
		assert.equal(readRecentForm(races, false), null);
	});

	it("reads fewer for a rookie", () => {
		assert.equal(readRecentForm(races.slice(0, 2), true).length, 2);
	});

	it("reads a withdrawal after a lap covered as a Retirement", () => {
		assert.deepEqual(readRecentForm([raced(2023, 20, "W", { laps: "47" })], true).map(({ result }) => result), ["R"]);
	});
});

describe("readDriverCareer", () => {
	it("takes a withdrawal after a lap covered for a GP start stopped before the end", () => {
		const career = readDriverCareer([raced(1974, 14, "W", { laps: "0" }), raced(1974, 15, "W", { laps: "25" }), raced(1975, 1, "5")], true);

		assert.equal(career.retirements, 1);
		assert.equal(career.firsts.start.round, 15);
		assert.deepEqual(career.bestFinish, { position: 5, count: 1 });
		assert.deepEqual(career.recentForm.map(({ result }) => result), ["W", "R", "5"]);
	});
});

describe("isValidDriverCareer", () => {
	const grandPrix = { season: 2012, round: 1, name: "Australian Grand Prix", circuit: { name: "Albert Park Grand Prix Circuit", slug: "albert-park", countryCode: "au" } };
	const career = {
		fastestLaps: 3,
		retirements: 13,
		bestFinish: { position: 1, count: 2 },
		firsts: { start: grandPrix, podium: null },
		recentForm: [{ ...grandPrix, result: "R" }]
	};

	it("accepts a well formed career, null where the driver has none", () => {
		assert.equal(isValidDriverCareer(career), true);
		assert.equal(isValidDriverCareer({ ...career, fastestLaps: null, bestFinish: null, recentForm: null }), true);
	});

	it("turns down a negative count, a malformed Best finish or a Grand Prix without circuit", () => {
		assert.equal(isValidDriverCareer({ ...career, retirements: -1 }), false);
		assert.equal(isValidDriverCareer({ ...career, retirements: null }), false);
		assert.equal(isValidDriverCareer({ ...career, bestFinish: { position: 0, count: 1 } }), false);
		assert.equal(isValidDriverCareer({ ...career, firsts: { start: { ...grandPrix, circuit: null }, podium: null } }), false);
		assert.equal(isValidDriverCareer({ ...career, firsts: undefined }), false);
	});

	it("turns down a Recent form of more than five Grands Prix or without results", () => {
		assert.equal(isValidDriverCareer({ ...career, recentForm: Array(6).fill({ ...grandPrix, result: "1" }) }), false);
		assert.equal(isValidDriverCareer({ ...career, recentForm: [grandPrix] }), false);
	});
});

describe("addFirstWinAndPole", () => {
	const grandPrix = (season, isWin, isPole) => ({ season, round: 1, name: `Grand Prix ${season}`, circuit: { name: "Circuit", slug: "circuit", countryCode: null }, team: { name: "Mercedes", slug: "mercedes" }, isWin, isPole });

	it("adds the earliest win and pole position of the list, the latest first", () => {
		const firsts = addFirstWinAndPole({ start: null, podium: null }, [grandPrix(2014, true, true), grandPrix(2012, false, true), grandPrix(2010, true, false)]);

		assert.equal(firsts.win.season, 2010);
		assert.equal(firsts.pole.season, 2012);
		assert.deepEqual(Object.keys(firsts.win), ["season", "round", "name", "circuit"]);
	});

	it("has neither for a driver who never won nor started first, nor the race results' ones for a driver not refreshed yet", () => {
		assert.deepEqual(addFirstWinAndPole(null, []), { start: null, podium: null, win: null, pole: null });
	});
});

describe("isSameValue", () => {
	it("compares objects by content, whatever the order of their keys", () => {
		assert.equal(isSameValue({ position: 1, count: 2 }, { count: 2, position: 1 }), true);
		assert.equal(isSameValue([{ result: "1" }], [{ result: "R" }]), false);
		assert.equal(isSameValue(null, { position: 1, count: 1 }), false);
		assert.equal(isSameValue(3, 3), true);
	});
});
