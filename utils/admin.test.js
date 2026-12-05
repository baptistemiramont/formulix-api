const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { sendRefresh } = require("./admin.js");

const { fetch: realFetch } = globalThis;

describe("sendRefresh", () => {
	const env = { API_URL: process.env.API_URL, REFRESH_TOKEN: process.env.REFRESH_TOKEN };

	beforeEach(() => {
		process.env.API_URL = "http://localhost:3999";
		process.env.REFRESH_TOKEN = "refresh-token";
	});

	afterEach(() => {
		globalThis.fetch = realFetch;
		for (const [key, value] of Object.entries(env)) {
			if (value === undefined) delete process.env[key];
			else process.env[key] = value;
		}
	});

	it("puts the body to the admin route with the refresh token, and gives back what the API answered", async () => {
		const sent = [];

		globalThis.fetch = async (url, options) => {
			sent.push({ url, method: options.method, headers: new Headers(options.headers), body: JSON.parse(options.body) });

			return new Response(JSON.stringify({ message: "ok", data: { circuits: [78, 78] } }), { status: 200 });
		};

		assert.deepEqual(await sendRefresh("/circuits", { circuits: [{ slug: "monza" }] }), { circuits: [78, 78] });
		assert.equal(sent.length, 1);
		assert.equal(sent[0].url, "http://localhost:3999/api/v1/admin/circuits");
		assert.equal(sent[0].method, "PUT");
		assert.equal(sent[0].headers.get("Authorization"), "Bearer refresh-token");
		assert.equal(sent[0].headers.get("Content-Type"), "application/json");
		assert.deepEqual(sent[0].body, { circuits: [{ slug: "monza" }] });
	});

	it("fails with the API's status, the route and its message", async () => {
		globalThis.fetch = async () => new Response(JSON.stringify({ message: "Teams must be a list of { slug, standings }" }), { status: 400 });

		await assert.rejects(sendRefresh("/constructors-standings", { teams: [] }), { message: "The API answered 400 to /constructors-standings: Teams must be a list of { slug, standings }" });
	});

	it("fails with the status text when the API answers without a body", async () => {
		globalThis.fetch = async () => new Response("<html>Bad Gateway</html>", { status: 502, statusText: "Bad Gateway" });

		await assert.rejects(sendRefresh("/drivers", { drivers: [] }), { message: "The API answered 502 to /drivers: Bad Gateway" });
	});
});
