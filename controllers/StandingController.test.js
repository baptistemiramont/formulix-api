const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// The models need a dialect to load; none of these requests reaches the database
process.env.DB_DIALECT = "mysql";
process.env.NODE_ENV = "test";
process.env.API_KEY = "test-api-key";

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
