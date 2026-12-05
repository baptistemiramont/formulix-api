const { describe, it, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { fetchCircuits, fetchDriverStandings, fetchConstructorStandingsAfterRound, fetchLatestSeason, fetchRaceResults } = require("./jolpica.js");

const { fetch: realFetch } = globalThis;

/**
 * Answers as Jolpica does with a season's drivers' standings, a page at a time
 * @param {number} total - The number of standings the season holds
 * @param {number[]} requested - Collects the offset of each request
 * @returns {(url: string) => Promise<Response>} The fetch to put in place
 */
function answerStandings(total, requested) {
	return async (url) => {
		const offset = Number(new URL(url).searchParams.get("offset"));
		const standings = Array.from({ length: Math.min(100, total - offset) }, (_, index) => ({ position: String(offset + index + 1) }));

		requested.push(offset);

		return new Response(JSON.stringify({
			MRData: { total: String(total), StandingsTable: { StandingsLists: total ? [{ season: "1953", round: "9", DriverStandings: standings }] : [] } }
		}));
	};
}

describe("fetchDriverStandings", () => {
	afterEach(() => {
		globalThis.fetch = realFetch;
	});

	it("puts together a season ranking more drivers than a page holds", async () => {
		const requested = [];

		globalThis.fetch = answerStandings(108, requested);

		const standings = await fetchDriverStandings("1953");

		assert.deepEqual(requested, [0, 100]);
		assert.equal(standings.DriverStandings.length, 108);
		assert.equal(standings.DriverStandings.at(-1).position, "108");
	});

	it("stops at the page that reaches the total, even a full one", async () => {
		const requested = [];

		globalThis.fetch = answerStandings(200, requested);

		const standings = await fetchDriverStandings("1953");

		assert.deepEqual(requested, [0, 100]);
		assert.equal(standings.DriverStandings.length, 200);
	});

	it("asks a single page for a season that fits in it", async () => {
		const requested = [];

		globalThis.fetch = answerStandings(20, requested);

		const standings = await fetchDriverStandings("1953");

		assert.deepEqual(requested, [0]);
		assert.equal(standings.DriverStandings.length, 20);
	});

	it("answers null for a season without standings", async () => {
		globalThis.fetch = answerStandings(0, []);

		assert.equal(await fetchDriverStandings("2027"), null);
	});
});

describe("fetchRaceResults", () => {
	afterEach(() => {
		globalThis.fetch = realFetch;
	});

	it("puts back together a race cut between two pages", async () => {
		const requested = [];
		const results = (from, count) => Array.from({ length: count }, (_, index) => ({ position: String(from + index) }));
		const pages = {
			0: [{ season: "1953", round: "1", Results: results(1, 60) }, { season: "1953", round: "2", Results: results(1, 40) }],
			100: [{ season: "1953", round: "2", Results: results(41, 20) }, { season: "1953", round: "3", Results: results(1, 30) }]
		};

		globalThis.fetch = async (url) => {
			const offset = Number(new URL(url).searchParams.get("offset"));

			requested.push(offset);

			return new Response(JSON.stringify({ MRData: { total: "150", RaceTable: { Races: pages[offset] } } }));
		};

		const races = await fetchRaceResults("/results/");

		assert.deepEqual(requested, [0, 100]);
		assert.deepEqual(races.map(({ round, Results }) => [round, Results.length]), [["1", 60], ["2", 60], ["3", 30]]);
		assert.equal(races[1].Results.at(-1).position, "60");
	});
});

describe("fetchCircuits", () => {
	afterEach(() => {
		globalThis.fetch = realFetch;
	});

	it("gathers every circuit, page after page", async () => {
		const requested = [];

		globalThis.fetch = async (url) => {
			const { pathname, searchParams } = new URL(url);
			const offset = Number(searchParams.get("offset"));

			requested.push(`${pathname} ${offset}`);

			return new Response(JSON.stringify({
				MRData: { total: "130", CircuitTable: { Circuits: Array.from({ length: Math.min(100, 130 - offset) }, (_, index) => ({ circuitId: `circuit-${offset + index}` })) } }
			}));
		};

		const circuits = await fetchCircuits();

		assert.deepEqual(requested, ["/ergast/f1/circuits/ 0", "/ergast/f1/circuits/ 100"]);
		assert.equal(circuits.length, 130);
		assert.equal(circuits.at(-1).circuitId, "circuit-129");
	});
});

describe("fetchConstructorStandingsAfterRound", () => {
	afterEach(() => {
		globalThis.fetch = realFetch;
	});

	it("asks for the standings after the round", async () => {
		const requested = [];

		globalThis.fetch = async (url) => {
			requested.push(new URL(url).pathname);

			return new Response(JSON.stringify({
				MRData: { total: "1", StandingsTable: { StandingsLists: [{ season: "2009", round: "3", ConstructorStandings: [{ positionText: "1" }] }] } }
			}));
		};

		const standings = await fetchConstructorStandingsAfterRound(2009, 3);

		assert.deepEqual(requested, ["/ergast/f1/2009/3/constructorstandings/"]);
		assert.equal(standings.round, "3");
	});
});

describe("Jolpica requests", () => {
	afterEach(() => {
		globalThis.fetch = realFetch;
	});

	it("name Formulix in their User-Agent: Jolpica turns down Node's own with a 403", async () => {
		const userAgents = [];

		globalThis.fetch = async (url, options) => {
			userAgents.push(new Headers(options?.headers).get("User-Agent"));

			return new Response(JSON.stringify({ MRData: { total: "77", SeasonTable: { Seasons: [{ season: "2026" }] } } }));
		};

		assert.equal(await fetchLatestSeason(), "2026");
		assert.equal(userAgents.length, 2);
		assert.ok(userAgents.every((userAgent) => /^FormulixRefresh\/\d/.test(userAgent ?? "")), `sent: ${userAgents.join(", ")}`);
	});
});
