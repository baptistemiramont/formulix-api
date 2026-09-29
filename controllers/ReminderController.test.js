const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");

// The models need a dialect to load; none of these requests reaches the database
process.env.DB_DIALECT = "mysql";
// Express prints the stack of the errors it answers, such as a body too large, except in tests
process.env.NODE_ENV = "test";
process.env.API_KEY = "test-api-key";

const { app } = require("../app.js");

const PUBLIC_KEY = "BNcRdreALRFXTkOOUHK1EtK2wtaz5Ry4YfYCA_0QTpQtUbVlUls0VJXg7A8u-Ts1XbjhazAkj7I99e8QcYP7DkM";

let server;
let baseUrl;

before(async () => {
	server = app.listen(0);
	await new Promise((resolve) => server.once("listening", resolve));
	baseUrl = `http://127.0.0.1:${server.address().port}/api/v1/reminders`;
});

after(() => server.close());

/**
 * Sends a request as the app does, with its API key
 * @param {string} method - The HTTP method
 * @param {string} path - The path after /api/v1/reminders
 * @param {object|string} [body] - The body, sent as JSON
 * @returns {Promise<{ status: number, body: object }>} The response status and body
 */
async function request(method, path, body) {
	const response = await fetch(`${baseUrl}${path}`, {
		method,
		headers: { APIKey: process.env.API_KEY, "Content-Type": "application/json" },
		body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body)
	});

	return { status: response.status, body: await response.json().catch(() => null) };
}

describe("reminders key", () => {
	it("gives the VAPID public key the app subscribes with", async () => {
		process.env.VAPID_PUBLIC_KEY = PUBLIC_KEY;

		assert.deepEqual(await request("GET", "/key"), { status: 200, body: { message: "ok", data: { publicKey: PUBLIC_KEY } } });
	});

	it("tells the app when reminders are not configured", async () => {
		delete process.env.VAPID_PUBLIC_KEY;

		assert.equal((await request("GET", "/key")).status, 503);
	});
});

describe("reminders subscription", () => {
	const subscription = {
		endpoint: "https://web.push.apple.com/QGuQyavXutnMH",
		keys: { p256dh: PUBLIC_KEY, auth: "tBHItJI5svbpez7KI4CCXg" },
		timeZone: "Europe/Paris"
	};

	it("refuses an endpoint outside the known push services", async () => {
		const { status } = await request("PUT", "/subscription", { ...subscription, endpoint: "https://127.0.0.1:3306/" });

		assert.equal(status, 400);
	});

	it("refuses a subscription without a known time zone", async () => {
		const { status } = await request("PUT", "/subscription", { ...subscription, timeZone: "Paris" });

		assert.equal(status, 400);
	});

	it("refuses a body heavier than a push subscription", async () => {
		const { status } = await request("PUT", "/subscription", { ...subscription, padding: "a".repeat(5000) });

		assert.equal(status, 413);
	});

	it("needs the endpoint to unsubscribe", async () => {
		assert.equal((await request("DELETE", "/subscription", {})).status, 400);
	});
});
