const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// The models need a dialect to load; none of these requests reaches the database
process.env.DB_DIALECT = "mysql";
process.env.NODE_ENV = "test";
process.env.REFRESH_TOKEN = "test-refresh-token";

const { app } = require("../app.js");

const DRIVER = {
	slug: "jean-eric-vergne",
	firstName: "Jean-Éric",
	lastName: "Vergne",
	country: "France",
	currentTeam: null,
	teams: ["toro-rosso"],
	podiums: 0,
	grandPrixParticipation: 58,
	worldChampionshipsTitle: 0,
	fastestLaps: 0,
	retirements: 13,
	bestFinish: { position: 6, count: 2 },
	firsts: { start: null, podium: null },
	recentForm: null,
	raceNumber: 25,
	code: "VER",
	dateOfBirth: "1990-04-25",
	wikipediaUrl: "https://en.wikipedia.org/wiki/Jean-%C3%89ric_Vergne"
};

let server;
let baseUrl;

before(async () => {
	server = app.listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/admin`;
});

after(() => server.close());

/**
 * Sends a drivers refresh, as the refresh script does
 * @param {object} body - The body, sent as JSON
 * @param {string} [token] - The refresh token
 * @returns {Promise<number>} The response status
 */
async function refreshDrivers(body, token = "test-refresh-token") {
	const response = await fetch(`${baseUrl}/drivers`, {
		method: "PUT",
		headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
		body: JSON.stringify(body)
	});

	await response.arrayBuffer();

	return response.status;
}

describe("drivers refresh", () => {
	it("answers only the refresh token", async () => {
		assert.equal(await refreshDrivers({ drivers: [DRIVER] }, "test-api-key"), 401);
	});

	it("turns down an empty list, which would mean the refresh failed", async () => {
		assert.equal(await refreshDrivers({ drivers: [] }), 400);
	});

	it("turns down a driver without a country", async () => {
		assert.equal(await refreshDrivers({ drivers: [{ ...DRIVER, country: null }] }), 400);
	});

	it("turns down a slug sent twice", async () => {
		assert.equal(await refreshDrivers({ drivers: [DRIVER, DRIVER] }), 400);
	});
});
