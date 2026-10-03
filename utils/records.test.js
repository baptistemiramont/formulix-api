const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { findRecord } = require("./records.js");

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
