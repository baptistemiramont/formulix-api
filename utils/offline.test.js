const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

process.env.API_URL = "https://api.example.com";

const { LISTS } = require("./constants.js");
const { collectAnswers, listKeptImages } = require("./offline.js");

// A page and a half of drivers: the second page holds the rest
const DRIVERS = Array.from({ length: LISTS.PAGE_SIZE + 6 }, (_, index) => ({
	slug: `driver-${index}`,
	firstName: "First",
	lastName: `Driver ${index}`,
	country: "France",
	worldChampionshipsTitle: 0,
	currentTeam: null
}));
const TEAMS = [{ slug: "ferrari", name: "Ferrari", fullName: "Scuderia Ferrari", isActive: true, worldChampionships: 16 }];
const CIRCUITS = [{ slug: "monza", name: "Autodromo Nazionale di Monza", locality: "Monza", country: "Italy", isActive: true }];

/**
 * Gives the championship of a season with standings in 2024 and 2025, the current one
 * @param {number} [season] - The season, the current one when none is given
 * @returns {Promise<object>} The championship
 */
async function findChampionship(season = 2025) {
	return { season, seasons: [2025, 2024], standings: [] };
}

const SOURCES = {
	listDrivers: async () => DRIVERS,
	listTeams: async () => TEAMS,
	listCircuits: async () => [],
	findDriver: async (slug) => ({ slug }),
	findTeam: async (slug) => ({ slug }),
	findCircuit: async (slug) => ({ slug }),
	findDriversChampionship: findChampionship,
	findConstructorsChampionship: async () => null,
	findRecords: async () => ({ totals: {}, records: {} })
};

describe("collectAnswers", () => {
	it("answers each page of a list as it opens, by the path the app asks for", async () => {
		const answers = await collectAnswers(SOURCES);

		assert.equal(answers["/drivers?page=1"].data.length, LISTS.PAGE_SIZE);
		assert.deepEqual(answers["/drivers?page=2"].data.map(({ slug }) => slug), DRIVERS.slice(LISTS.PAGE_SIZE).map(({ slug }) => slug));
		assert.equal(answers["/drivers?page=3"], undefined);
		assert.equal(answers["/drivers?page=1"].meta.pageCount, 2);
	});

	it("answers the whole teams list, which the app reads the teams' colours from", async () => {
		const answers = await collectAnswers(SOURCES);

		assert.deepEqual(answers["/teams"], { message: "ok", data: TEAMS });
	});

	it("answers the whole circuits list, which the app places on its map", async () => {
		const answers = await collectAnswers({ ...SOURCES, listCircuits: async () => CIRCUITS });

		assert.deepEqual(answers["/circuits"], { message: "ok", data: CIRCUITS });
		assert.deepEqual(answers["/circuits?page=1"].data, CIRCUITS);
	});

	it("answers every driver, team and circuit page, as their routes do", async () => {
		const answers = await collectAnswers(SOURCES);

		assert.deepEqual(answers["/drivers/driver-29"], { message: "ok", data: { slug: "driver-29" } });
		assert.deepEqual(answers["/teams/ferrari"], { message: "ok", data: { slug: "ferrari" } });
		assert.equal(Object.keys(answers).some((path) => path.startsWith("/circuits")), false);
	});

	it("answers the Current season's standings with and without its year, and every season before it", async () => {
		const answers = await collectAnswers(SOURCES);

		assert.equal(answers["/standings/drivers"].data.season, 2025);
		assert.deepEqual(answers["/standings/drivers?season=2025"], answers["/standings/drivers"]);
		assert.equal(answers["/standings/drivers?season=2024"].data.season, 2024);
		assert.equal(Object.keys(answers).some((path) => path.startsWith("/standings/teams")), false);
	});

	it("answers the Records", async () => {
		const answers = await collectAnswers(SOURCES);

		assert.deepEqual(answers["/records"], { message: "ok", data: { totals: {}, records: {} } });
	});
});

describe("listKeptImages", () => {
	it("keeps the cutouts and the logos, each once, with the default ones", () => {
		assert.deepEqual(listKeptImages(
			["lewis-hamilton.webp", "default-driver-avatar.webp"],
			["ferrari.webp", "ferrari.webp", "default-team-logo.webp"]
		), [
			"https://api.example.com/assets/images/drivers/default-driver-avatar.webp",
			"https://api.example.com/assets/images/drivers/lewis-hamilton.webp",
			"https://api.example.com/assets/images/teams/default-team-logo.webp",
			"https://api.example.com/assets/images/teams/ferrari.webp"
		]);
	});

	it("leaves the free photos out, kept once their driver's page was seen", () => {
		assert.deepEqual(listKeptImages(["photos/jim-clark.webp"], []), [
			"https://api.example.com/assets/images/drivers/default-driver-avatar.webp",
			"https://api.example.com/assets/images/teams/default-team-logo.webp"
		]);
	});
});
