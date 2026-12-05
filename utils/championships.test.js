const { describe, it } = require("node:test");
const assert = require("node:assert/strict");

process.env.API_URL = "https://api.example.com";

const { findSeason, isValidSeason, toConstructorsChampionship, toDriversChampionship } = require("./championships.js");

// Racing Bulls, as Toro Rosso until 2019: its colour is only known under its current name
const RACING_BULLS = {
	name: "Racing Bulls",
	slug: "rb",
	logo: "rb.webp",
	color: "#6C98FF",
	TeamDetails: [
		{ name: "Toro Rosso", slug: "toro-rosso", logo: "toro-rosso.webp", yearOfStart: 2006, yearOfEnd: 2019 },
		{ name: "Racing Bulls", slug: "rb", logo: "rb.webp", yearOfStart: 2024, yearOfEnd: null }
	]
};
const MERCEDES = {
	name: "Mercedes",
	slug: "mercedes",
	logo: "mercedes.webp",
	color: "#27F4D2",
	TeamDetails: [{ name: "Mercedes", slug: "mercedes", logo: "mercedes.webp", yearOfStart: 2010, yearOfEnd: null }]
};
const GRANDS_PRIX = [{ round: 1, name: "Australian Grand Prix" }, { round: 2, name: "Bahrain Grand Prix" }];

/**
 * Builds a Drivers' standing as the database holds it, with its driver
 * @param {number} driverId - The driver's id
 * @param {string} lastName - The driver's last name
 * @param {object} fields - The standing's position, points and teams, and what sets it apart
 * @returns {object} The standing
 */
function driverStanding(driverId, lastName, fields) {
	return {
		driverId,
		season: 2019,
		wins: 0,
		isExcluded: false,
		isFinal: true,
		isClinched: false,
		Driver: { firstName: "A", lastName, slug: lastName.toLowerCase(), avatar: `${lastName.toLowerCase()}.webp` },
		...fields
	};
}

describe("isValidSeason", () => {
	it("takes a year, or no season at all for the Current season", () => {
		assert.deepEqual([undefined, "2019", 1950].map(isValidSeason), [true, true, true]);
	});

	it("turns down anything else, a list of seasons included", () => {
		assert.deepEqual(["", "abc", "19", "20190", ["2019", "2020"]].map(isValidSeason), [false, false, false, false, false]);
	});
});

describe("findSeason", () => {
	const seasons = [2019, 2018, 1988];

	it("finds the Current season when none is asked for", () => {
		assert.equal(findSeason(undefined, seasons), 2019);
	});

	it("finds a season asked for by its year, only among the ones with standings", () => {
		assert.equal(findSeason("1988", seasons), 1988);
		assert.equal(findSeason(2018, seasons), 2018);
		assert.equal(findSeason("1949", seasons), undefined);
	});
});

describe("toDriversChampionship", () => {
	const standings = [
		driverStanding(3, "Kubica", { position: null, points: 1, teams: [{ name: "Williams", slug: "williams" }] }),
		driverStanding(2, "Gasly", { position: 7, points: 95, teams: [{ name: "Red Bull", slug: "red-bull" }, { name: "Toro Rosso", slug: "rb" }] }),
		driverStanding(1, "Hamilton", { position: 1, points: 413, wins: 11, teams: [{ name: "Mercedes", slug: "mercedes" }] })
	];
	const championship = toDriversChampionship({
		season: 2019,
		seasons: [2019, 2018],
		standings,
		roundStandings: [
			{ driverId: 1, round: 1, position: 2, points: 19 },
			{ driverId: 1, round: 2, position: 1, points: 44 },
			{ driverId: 2, round: 2, position: 9, points: 2 }
		],
		grandsPrix: [GRANDS_PRIX[0]],
		raceResults: [{ driverId: 1, round: 1, result: "2", points: 19 }, { driverId: 1, round: 2, result: "1", points: 25 }],
		teams: [RACING_BULLS, MERCEDES]
	});

	it("ranks the drivers by their place, the unclassified last, each with the team they ended the season with", () => {
		assert.deepEqual(championship.standings.map(({ driver, team }) => [driver.slug, team]), [
			["hamilton", { name: "Mercedes", slug: "mercedes", color: "#27F4D2" }],
			["gasly", { name: "Toro Rosso", slug: "rb", color: null }],
			["kubica", { name: "Williams", slug: "williams", color: null }]
		]);
	});

	it("tells the World title once the season is over", () => {
		assert.deepEqual(championship.standings.map(({ isTitle }) => isTitle), [true, false, false]);
		assert.equal(championship.isFinal, true);
	});

	it("lines each driver's Standings after a round and Race results up with the Rounds, named after their Grand Prix", () => {
		const [hamilton, gasly] = championship.standings;

		assert.deepEqual(championship.rounds, [{ round: 1, name: "Australian Grand Prix" }, { round: 2, name: null }]);
		assert.deepEqual(hamilton.afterRounds, [{ position: 2, points: 19 }, { position: 1, points: 44 }]);
		assert.deepEqual(gasly.afterRounds, [null, { position: 9, points: 2 }]);
		assert.deepEqual(hamilton.raceResults, [{ result: "2", points: 19 }, { result: "1", points: 25 }]);
		assert.deepEqual(gasly.raceResults, [null, null]);
	});

	it("is not final while a standing of the season is not", () => {
		const running = toDriversChampionship({
			season: 2026,
			seasons: [2026],
			standings: [driverStanding(1, "Antonelli", { season: 2026, position: 1, points: 410, isFinal: false, isClinched: true, teams: [{ name: "Mercedes", slug: "mercedes" }] })],
			roundStandings: [],
			grandsPrix: [],
			raceResults: [],
			teams: [MERCEDES]
		});

		assert.equal(running.isFinal, false);
		assert.equal(running.standings[0].isTitle, true);
	});
});

describe("toConstructorsChampionship", () => {
	const teamStanding = (teamId, team, fields) => ({ teamId, season: 2019, wins: 0, isExcluded: false, isFinal: true, isClinched: false, Team: team, ...fields });
	const championship = toConstructorsChampionship({
		season: 2019,
		seasons: [2019],
		standings: [
			teamStanding(2, RACING_BULLS, { position: 6, points: 85 }),
			teamStanding(1, MERCEDES, { position: 1, points: 739, wins: 15 })
		],
		roundStandings: [{ teamId: 1, round: 1, position: 1, points: 44 }, { teamId: 2, round: 1, position: 7, points: 4 }],
		grandsPrix: GRANDS_PRIX.slice(0, 1)
	});

	it("names each team as it raced that season, with its logo then, its colour only under its current name", () => {
		assert.deepEqual(championship.standings.map(({ team }) => team), [
			{ name: "Mercedes", slug: "mercedes", logo: "https://api.example.com/assets/images/teams/mercedes.webp", color: "#27F4D2" },
			{ name: "Toro Rosso", slug: "rb", logo: "https://api.example.com/assets/images/teams/toro-rosso.webp", color: null }
		]);
	});

	it("tells the Constructors' title and each team's Standings after a round", () => {
		assert.deepEqual(championship.standings.map(({ isTitle, afterRounds }) => [isTitle, afterRounds]), [
			[true, [{ position: 1, points: 44 }]],
			[false, [{ position: 7, points: 4 }]]
		]);
	});
});
