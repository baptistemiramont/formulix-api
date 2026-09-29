const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { readDriverIdentity, isValidDriverIdentity } = require("./identity.js");

/**
 * Builds a race as Jolpica returns it for a single driver
 * @param {object} driver - The driver, as Jolpica describes them
 * @returns {object} The race, with the driver's result only
 */
function race(driver) {
	return { Results: [{ Driver: driver }] };
}

const NORRIS = {
	driverId: "norris",
	permanentNumber: "1",
	code: "NOR",
	url: "http://en.wikipedia.org/wiki/Lando_Norris",
	dateOfBirth: "1999-11-13"
};

describe("readDriverIdentity", () => {
	it("reads the race number, code, date of birth and Wikipedia link", () => {
		assert.deepEqual(readDriverIdentity([race({ ...NORRIS, permanentNumber: "4" }), race(NORRIS)]), {
			raceNumber: 1,
			code: "NOR",
			dateOfBirth: "1999-11-13",
			wikipediaUrl: "https://en.wikipedia.org/wiki/Lando_Norris"
		});
	});

	it("leaves out what Jolpica does not know", () => {
		assert.deepEqual(readDriverIdentity([race({ driverId: "kubica" })]), {
			raceNumber: null,
			code: null,
			dateOfBirth: null,
			wikipediaUrl: null
		});
	});

	it("knows nothing without any race", () => {
		assert.deepEqual(readDriverIdentity([]), { raceNumber: null, code: null, dateOfBirth: null, wikipediaUrl: null });
	});
});

describe("isValidDriverIdentity", () => {
	const identity = { raceNumber: 1, code: "NOR", dateOfBirth: "1999-11-13", wikipediaUrl: "https://en.wikipedia.org/wiki/Lando_Norris" };

	it("accepts an identity as readDriverIdentity returns it", () => {
		assert.equal(isValidDriverIdentity(identity), true);
		assert.equal(isValidDriverIdentity({ raceNumber: null, code: null, dateOfBirth: null, wikipediaUrl: null }), true);
	});

	it("rejects a malformed field", () => {
		assert.equal(isValidDriverIdentity({ ...identity, raceNumber: 0 }), false);
		assert.equal(isValidDriverIdentity({ ...identity, raceNumber: "1" }), false);
		assert.equal(isValidDriverIdentity({ ...identity, code: "nor" }), false);
		assert.equal(isValidDriverIdentity({ ...identity, dateOfBirth: "13/11/1999" }), false);
		assert.equal(isValidDriverIdentity({ ...identity, wikipediaUrl: "http://en.wikipedia.org/wiki/Lando_Norris" }), false);
	});

	it("rejects a missing field", () => {
		assert.equal(isValidDriverIdentity({ ...identity, code: undefined }), false);
		assert.equal(isValidDriverIdentity(null), false);
	});
});
