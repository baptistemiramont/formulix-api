const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// The models need a dialect to load; none of these requests reaches the database
process.env.DB_DIALECT = "mysql";
process.env.NODE_ENV = "test";
process.env.API_KEY = "test-api-key";
process.env.REFRESH_TOKEN = "test-refresh-token";

const { app } = require("../app.js");

let server;
let baseUrl;

before(async () => {
	server = app.listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/standings`;
});

after(() => server.close());

/**
 * Asks for standings as the app does, with its API key
 * @param {string} path - The path after /api/v1/standings, with its query string
 * @returns {Promise<{ status: number, body: object }>} The response status and body
 */
async function request(path) {
	const response = await fetch(`${baseUrl}${path}`, { headers: { APIKey: process.env.API_KEY } });

	return { status: response.status, body: await response.json() };
}

describe("standings", () => {
	it("turns down a season that is not a year", async () => {
		assert.deepEqual(await request("/drivers?season=latest"), { status: 400, body: { message: "Season must be a year" } });
		assert.equal((await request("/teams?season=19588")).status, 400);
	});

	it("turns down a season given twice", async () => {
		assert.equal((await request("/drivers?season=1988&season=1989")).status, 400);
	});
});

describe("standings after a round refresh", () => {
	/**
	 * Sends Standings after a round, as the refresh script does
	 * @param {object} body - The body, sent as JSON
	 * @param {string} [token] - The refresh token
	 * @returns {Promise<number>} The response status
	 */
	async function refresh(body, token = "test-refresh-token") {
		const response = await fetch(baseUrl.replace("/standings", "/admin/round-standings"), {
			method: "PUT",
			headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
			body: JSON.stringify(body)
		});

		await response.arrayBuffer();

		return response.status;
	}

	const hamilton = { slug: "lewis-hamilton", standings: [{ season: 2026, round: 1, position: 1, points: 25 }] };

	it("answers only the refresh token", async () => {
		assert.equal(await refresh({ drivers: [hamilton], teams: [] }, "test-api-key"), 401);
	});

	it("turns down a refresh without any driver's standing", async () => {
		assert.equal(await refresh({ drivers: [], teams: [] }), 400);
		assert.equal(await refresh({ drivers: [{ slug: "lewis-hamilton", standings: [] }], teams: [] }), 400);
	});

	it("turns down a refresh without teams or with a malformed standing", async () => {
		assert.equal(await refresh({ drivers: [hamilton] }), 400);
		assert.equal(await refresh({ drivers: [hamilton], teams: [{ slug: "ferrari", standings: [{ season: 2026, round: "1", position: 1, points: 43 }] }] }), 400);
	});
});

describe("race results refresh", () => {
	/**
	 * Sends Race results, as the drivers' refresh does
	 * @param {object} body - The body, sent as JSON
	 * @param {string} [token] - The refresh token
	 * @returns {Promise<number>} The response status
	 */
	async function refresh(body, token = "test-refresh-token") {
		const response = await fetch(baseUrl.replace("/standings", "/admin/race-results"), {
			method: "PUT",
			headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
			body: JSON.stringify(body)
		});

		await response.arrayBuffer();

		return response.status;
	}

	const result = { season: 2026, round: 1, result: "1", points: 25, grid: 2, team: { name: "Mercedes", slug: "mercedes" } };

	it("answers only the refresh token", async () => {
		assert.equal(await refresh({ drivers: [{ slug: "kimi-antonelli", results: [result] }] }, "test-api-key"), 401);
	});

	it("turns down a refresh without any Race result, as a failed one would send", async () => {
		assert.equal(await refresh({ drivers: [] }), 400);
		assert.equal(await refresh({ drivers: [{ slug: "kimi-antonelli", results: [] }] }), 400);
		assert.equal(await refresh({}), 400);
	});

	it("turns down a malformed Race result", async () => {
		assert.equal(await refresh({ drivers: [{ slug: "kimi-antonelli", results: [{ ...result, result: "DNF" }] }] }), 400);
		assert.equal(await refresh({ drivers: [{ slug: "kimi-antonelli", results: [{ ...result, round: "1" }] }] }), 400);
	});
});
