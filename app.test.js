const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// The rate limit only applies in production, and the models need a dialect to load
process.env.NODE_ENV = "production";
process.env.DB_DIALECT = "mysql";

const { app } = require("./app.js");

const LIMIT = 200;

let server;
let baseUrl;

before(async () => {
	server = app.listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

/**
 * Sends a request as nginx forwards it for a visitor
 * @param {string} path - The requested path
 * @param {string} forwardedFor - The X-Forwarded-For header nginx sends
 * @returns {Promise<number>} The response status
 */
async function request(path, forwardedFor) {
	const response = await fetch(`${baseUrl}${path}`, { headers: { "X-Forwarded-For": forwardedFor } });

	await response.arrayBuffer();

	return response.status;
}

/**
 * Uses up a visitor's whole request quota
 * @param {string} visitor - The visitor address
 */
async function exhaustQuota(visitor) {
	for (let i = 0; i < LIMIT; i++) {
		await request("/api/v1/drivers", visitor);
	}
}

describe("rate limit", () => {
	it("gives each visitor their own quota", async () => {
		await exhaustQuota("203.0.113.1");

		assert.equal(await request("/api/v1/drivers", "203.0.113.1"), 429);
		assert.notEqual(await request("/api/v1/drivers", "203.0.113.2"), 429);
	});

	it("ignores an address forged at the head of X-Forwarded-For", async () => {
		await exhaustQuota("203.0.113.3");

		// nginx appends the real address: a visitor can only add entries before it
		assert.equal(await request("/api/v1/drivers", "198.51.100.7, 203.0.113.3"), 429);
	});

	it("does not count images", async () => {
		for (let i = 0; i < LIMIT; i++) {
			await request("/assets/images/drivers/lando-norris.png", "203.0.113.4");
		}

		assert.equal(await request("/assets/images/drivers/lando-norris.png", "203.0.113.4"), 200);
		assert.notEqual(await request("/api/v1/drivers", "203.0.113.4"), 429);
	});
});
