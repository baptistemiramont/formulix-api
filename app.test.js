const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");

// NODE_ENV stays unset, as a server started without it: every safeguard must hold. The models need a dialect to load
process.env.DB_DIALECT = "mysql";
process.env.API_KEY = "test-api-key";
process.env.VAPID_PUBLIC_KEY = "test-vapid-public-key";

const { app } = require("./app.js");
const { handleError } = require("./middlewares/index.js");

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
 * Sends a request as the app does, with the API key
 * @param {string} path - The requested path
 * @param {RequestInit} [init] - The request options, their headers added to the API key
 * @returns {Promise<Response>} The response
 */
function requestWithKey(path, init = {}) {
	return fetch(`${baseUrl}${path}`, { ...init, headers: { apikey: "test-api-key", ...init.headers } });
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
			await request("/assets/images/drivers/lando-norris.webp", "203.0.113.4");
		}

		assert.equal(await request("/assets/images/drivers/lando-norris.webp", "203.0.113.4"), 200);
		assert.notEqual(await request("/api/v1/drivers", "203.0.113.4"), 429);
	});
});

describe("API key", () => {
	it("lets the app's key through", async () => {
		const response = await requestWithKey("/api/v1/reminders/key");

		assert.equal(response.status, 200);
		assert.equal((await response.json()).data.publicKey, "test-vapid-public-key");
	});

	it("turns down another key", async () => {
		const response = await fetch(`${baseUrl}/api/v1/reminders/key`, { headers: { apikey: "test-api-kez" } });

		assert.equal(response.status, 401);
		assert.deepEqual(await response.json(), { message: "Invalid API key" });
	});
});

describe("errors", () => {
	it("answers an unknown route in JSON", async () => {
		const response = await requestWithKey("/api/v1/unknown");

		assert.equal(response.status, 404);
		assert.deepEqual(await response.json(), { message: "Not Found" });
	});

	it("answers a malformed body in JSON", async () => {
		const response = await requestWithKey("/api/v1/reminders/subscription", {
			method: "PUT",
			headers: { "Content-Type": "application/json" },
			body: "{ not json"
		});

		assert.equal(response.status, 400);
		assert.equal(typeof (await response.json()).message, "string");
	});

	it("keeps a server failure's details in the logs", async () => {
		const failing = express()
			.get("/", () => {
				throw new Error("connect ECONNREFUSED 10.0.0.2:3306");
			})
			.use(handleError);
		const failingServer = failing.listen(0);

		await new Promise((resolve) => failingServer.once("listening", resolve));

		const { error: logError } = console;
		const logged = [];

		console.error = (error) => logged.push(error);

		try {
			const response = await fetch(`http://127.0.0.1:${failingServer.address().port}/`);

			assert.equal(response.status, 500);
			assert.deepEqual(await response.json(), { message: "Internal Server Error" });
			assert.match(logged[0].message, /ECONNREFUSED/);
		} finally {
			console.error = logError;
			failingServer.close();
		}
	});
});

describe("CORS", () => {
	it("lets the app read the answers", async () => {
		const response = await requestWithKey("/api/v1/reminders/key", { headers: { Origin: "https://formulix.baptistemiramont.fr" } });

		assert.equal(response.headers.get("access-control-allow-origin"), "https://formulix.baptistemiramont.fr");
	});

	it("lets the app read the images, to keep them in its Offline copy", async () => {
		const response = await fetch(`${baseUrl}/assets/images/teams/ferrari.webp`, { headers: { Origin: "https://formulix.baptistemiramont.fr" } });

		await response.arrayBuffer();
		assert.equal(response.headers.get("access-control-allow-origin"), "https://formulix.baptistemiramont.fr");
	});

	it("keeps another origin from reading them, without failing", async () => {
		const response = await requestWithKey("/api/v1/reminders/key", { headers: { Origin: "https://example.com" } });

		assert.equal(response.status, 200);
		assert.equal(response.headers.get("access-control-allow-origin"), null);
	});
});

describe("headers", () => {
	it("does not tell the server's framework", async () => {
		const response = await requestWithKey("/api/v1/reminders/key");

		assert.equal(response.headers.get("x-powered-by"), null);
	});

	it("sets the security headers", async () => {
		const response = await requestWithKey("/api/v1/reminders/key");

		assert.equal(response.headers.get("x-content-type-options"), "nosniff");
		assert.match(response.headers.get("strict-transport-security"), /max-age=\d+/);
	});

	it("lets the app show the images, on the same site", async () => {
		const response = await fetch(`${baseUrl}/assets/images/teams/ferrari.webp`);

		assert.equal(response.headers.get("cross-origin-resource-policy"), "same-site");
	});

	it("leads an image address from before WebP to the WebP that replaced it", async () => {
		for (const image of ["drivers/lando-norris.png", "drivers/photos/jim-clark.jpg", "teams/ferrari.png"]) {
			const response = await fetch(`${baseUrl}/assets/images/${image}`);

			await response.arrayBuffer();
			assert.equal(response.headers.get("content-type"), "image/webp", image);
		}
	});

	it("still answers a missing image with a 404", async () => {
		const response = await fetch(`${baseUrl}/assets/images/drivers/no-such-driver.png`);

		await response.arrayBuffer();
		assert.equal(response.status, 404);
	});

	it("lets browsers keep the images for a day", async () => {
		const response = await fetch(`${baseUrl}/assets/images/teams/ferrari.webp`);

		assert.equal(response.headers.get("cache-control"), "public, max-age=86400");
	});
});
