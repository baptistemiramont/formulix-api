const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { findRecord, computeSharesOfWins } = require("./records.js");

const DRIVERS = [
	{ slug: "lewis-hamilton", worldChampionshipsTitle: 7, podiums: 207 },
	{ slug: "michael-schumacher", worldChampionshipsTitle: 7, podiums: 155 },
	{ slug: "max-verstappen", worldChampionshipsTitle: 4, podiums: 127 }
];

describe("findRecord", () => {
	it("gives the best mark and its holder", () => {
		assert.deepEqual(findRecord(DRIVERS, ({ podiums }) => podiums), { count: 207, holders: [DRIVERS[0]] });
	});

	it("shares a Record between everyone tied on it, in the order given", () => {
		assert.deepEqual(findRecord(DRIVERS, ({ worldChampionshipsTitle }) => worldChampionshipsTitle), {
			count: 7,
			holders: [DRIVERS[0], DRIVERS[1]]
		});
	});

	it("gives null when nobody has any", () => {
		assert.equal(findRecord(DRIVERS, () => 0), null);
		assert.equal(findRecord([], ({ podiums }) => podiums), null);
	});
});

describe("computeSharesOfWins", () => {
	const teams = [
		{ name: "Ferrari", slug: "ferrari", color: "E8002D" },
		{ name: "Mercedes", slug: "mercedes", color: "27F4D2" },
		{ name: "Vanwall", slug: "vanwall", color: "004225" },
		{ name: "Minardi", slug: "minardi", color: "000000" }
	];
	const grandsPrix = [
		{ season: 1957, teamSlugs: ["vanwall"] },
		{ season: 1957, teamSlugs: ["vanwall", "vanwall"] },
		{ season: 1957, teamSlugs: ["ferrari"] },
		{ season: 2014, teamSlugs: ["mercedes"] },
		{ season: 2014, teamSlugs: ["mercedes"] },
		{ season: 2014, teamSlugs: [null] }
	];

	it("names the teams that won the most, with their colour, and leaves out those that never won", () => {
		assert.deepEqual(computeSharesOfWins(grandsPrix, teams, 2).teams, [
			{ name: "Mercedes", slug: "mercedes", color: "27F4D2", wins: 2 },
			{ name: "Vanwall", slug: "vanwall", color: "004225", wins: 2 }
		]);
	});

	it("counts each season's wins of the named teams and of the others together, a shared car once", () => {
		assert.deepEqual(computeSharesOfWins(grandsPrix, teams, 2).seasons, [
			{ season: 1957, grandsPrix: 3, wins: [0, 2], others: 1 },
			{ season: 2014, grandsPrix: 3, wins: [2, 0], others: 1 }
		]);
	});
});
