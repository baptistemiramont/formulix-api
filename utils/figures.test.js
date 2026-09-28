const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { countGrandPrixStarts, countPodiums, countWorldTitles, computeDriverFigures, isValidDriverFigures } = require("./figures.js");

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

describe("countWorldTitles", () => {
	const champions = new Map([["2008", "hamilton"], ["2009", "button"], ["2014", "hamilton"]]);

	it("counts the seasons won by the driver", () => {
		assert.equal(countWorldTitles("hamilton", champions), 2);
	});

	it("gives no title to a driver who never won", () => {
		assert.equal(countWorldTitles("alonso", champions), 0);
	});
});

describe("computeDriverFigures", () => {
	it("gathers podiums, GP starts and world titles", () => {
		const races = [race("1"), race("3"), race("W", "0"), race("R", "0")];
		const champions = new Map([["2021", "max_verstappen"]]);

		assert.deepEqual(computeDriverFigures("max_verstappen", races, champions), {
			podiums: 2,
			grandPrixParticipation: 3,
			worldChampionshipsTitle: 1
		});
	});
});

describe("isValidDriverFigures", () => {
	const figures = { slug: "lando-norris", podiums: 49, grandPrixParticipation: 166, worldChampionshipsTitle: 1 };

	it("accepts natural numbers with a slug", () => {
		assert.equal(isValidDriverFigures(figures), true);
	});

	it("refuses a missing slug, a negative or a non-integer figure", () => {
		assert.equal(isValidDriverFigures({ ...figures, slug: "" }), false);
		assert.equal(isValidDriverFigures({ ...figures, podiums: -1 }), false);
		assert.equal(isValidDriverFigures({ ...figures, grandPrixParticipation: "166" }), false);
		assert.equal(isValidDriverFigures({ ...figures, worldChampionshipsTitle: undefined }), false);
		assert.equal(isValidDriverFigures(null), false);
	});
});
