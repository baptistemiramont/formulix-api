const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// The models need a dialect to load; the database itself is stood in for. No API key is set: the health must not need one
process.env.DB_DIALECT = "mysql";

const { app } = require("../app.js");
const { sequelize } = require("../database/index.js");

let server;
let baseUrl;

before(async () => {
	server = app.listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/health`;
});

after(() => server.close());

/**
 * Asks for the API's health as the container's healthcheck does, without any key
 * @returns {Promise<{ status: number, body: object }>} The response status and body
 */
async function requestHealth() {
	const response = await fetch(baseUrl);

	return { status: response.status, body: await response.json() };
}

describe("health", () => {
	it("answers once the database does", async (t) => {
		t.mock.method(sequelize, "authenticate", async () => {});

		assert.deepEqual(await requestHealth(), { status: 200, body: { message: "ok" } });
	});

	it("tells that the database is out of reach, without its cause", async (t) => {
		t.mock.method(sequelize, "authenticate", async () => {
			throw new Error("connect ECONNREFUSED 172.18.0.2:3306");
		});
		const logged = t.mock.method(console, "error", () => {});

		assert.deepEqual(await requestHealth(), { status: 503, body: { message: "Database not reached" } });
		assert.match(logged.mock.calls[0].arguments[0], /ECONNREFUSED/);
	});
});
