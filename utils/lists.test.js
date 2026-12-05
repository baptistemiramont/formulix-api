const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { LIST_SPECS, NO_CURRENT_TEAM, listItems, matchesSearch, orderCircuits, orderDrivers, orderTeams } = require("./lists.js");
const { LISTS } = require("./constants.js");

/**
 * Builds a driver as the drivers list shows them
 * @param {string} firstName - The first name
 * @param {string} lastName - The last name
 * @param {object} [fields] - The fields to set apart from the defaults
 * @returns {object} The driver
 */
function driver(firstName, lastName, fields = {}) {
	return { firstName, lastName, country: "France", worldChampionshipsTitle: 0, currentTeam: null, ...fields };
}

const MCLAREN = { name: "McLaren", slug: "mclaren" };
const ALPINE = { name: "Alpine", slug: "alpine" };

const DRIVERS = [
	driver("Pierre", "Gasly", { currentTeam: ALPINE }),
	driver("Lando", "Norris", { country: "United Kingdom", worldChampionshipsTitle: 1, currentTeam: MCLAREN }),
	driver("Oscar", "Piastri", { country: "Australia", currentTeam: MCLAREN }),
	driver("Lewis", "Hamilton", { country: "United Kingdom", worldChampionshipsTitle: 7 }),
	driver("Alain", "Prost", { worldChampionshipsTitle: 4 }),
	driver("Jean-Éric", "Vergne"),
	driver("Graham", "Hill", { country: "United Kingdom", worldChampionshipsTitle: 2 })
];

const TEAMS = [
	{ name: "Ferrari", fullName: "Scuderia Ferrari HP", isActive: true, worldChampionships: 16 },
	{ name: "Haas F1 Team", fullName: "MoneyGram Haas F1 Team", isActive: true, worldChampionships: 0 },
	{ name: "Brabham", fullName: "Motor Racing Developments", isActive: false, worldChampionships: 2 },
	{ name: "Minardi", fullName: "Minardi Team", isActive: false, worldChampionships: 0 }
];

const CIRCUITS = [
	{ name: "Autodromo Nazionale di Monza", locality: "Monza", country: "Italy", isActive: true },
	{ name: "Suzuka Circuit", locality: "Suzuka", country: "Japan", isActive: true },
	{ name: "Autodromo Enzo e Dino Ferrari", locality: "Imola", country: "Italy", isActive: false },
	{ name: "Circuit Paul Ricard", locality: "Le Castellet", country: "France", isActive: false }
];

const names = ({ data }) => data.map(({ lastName, name }) => lastName ?? name);

describe("matchesSearch", () => {
	it("finds a name from the start of any of its words, whatever the case", () => {
		assert.equal(matchesSearch(["Lewis", "Hamilton"], "HAM"), true);
		assert.equal(matchesSearch(["Lewis", "Hamilton"], "lewis ham"), true);
	});

	it("does not find a name from the middle of a word", () => {
		assert.equal(matchesSearch(["Graham", "Hill"], "ham"), false);
	});

	it("ignores accents, on either side", () => {
		assert.equal(matchesSearch(["Jean-Éric", "Vergne"], "eric"), true);
		assert.equal(matchesSearch(["Kimi", "Raikkonen"], "räikkönen"), true);
	});

	it("needs every word searched", () => {
		assert.equal(matchesSearch(["Lewis", "Hamilton"], "lewis prost"), false);
	});
});

describe("listItems", () => {
	it("gives the whole list, in its order and without meta, when nothing is asked", () => {
		const list = listItems(DRIVERS, {}, LIST_SPECS.drivers);

		assert.deepEqual(list, { data: DRIVERS });
	});

	it("searches the drivers by name", () => {
		assert.deepEqual(names(listItems(DRIVERS, { search: "  ham " }, LIST_SPECS.drivers)), ["Hamilton"]);
	});

	it("keeps the drivers of a current team, or those without one", () => {
		assert.deepEqual(names(listItems(DRIVERS, { team: "mclaren" }, LIST_SPECS.drivers)), ["Norris", "Piastri"]);
		assert.deepEqual(names(listItems(DRIVERS, { team: NO_CURRENT_TEAM }, LIST_SPECS.drivers)), ["Hamilton", "Prost", "Vergne", "Hill"]);
	});

	it("combines nationality and world champions", () => {
		const list = listItems(DRIVERS, { nationality: "United Kingdom", champion: "true" }, LIST_SPECS.drivers);

		assert.deepEqual(names(list), ["Norris", "Hamilton", "Hill"]);
	});

	it("ignores a filter left empty", () => {
		assert.equal(listItems(DRIVERS, { search: "", team: "" }, LIST_SPECS.drivers).data.length, DRIVERS.length);
	});

	it("searches the teams by name or full name, and filters them by status and title", () => {
		assert.deepEqual(names(listItems(TEAMS, { search: "scuderia" }, LIST_SPECS.teams)), ["Ferrari"]);
		assert.deepEqual(names(listItems(TEAMS, { status: "inactive" }, LIST_SPECS.teams)), ["Brabham", "Minardi"]);
		assert.deepEqual(names(listItems(TEAMS, { status: "active", titled: "true" }, LIST_SPECS.teams)), ["Ferrari"]);
	});

	it("searches the circuits by name, locality or country, and filters them by status and country", () => {
		assert.deepEqual(names(listItems(CIRCUITS, { search: "imola" }, LIST_SPECS.circuits)), ["Autodromo Enzo e Dino Ferrari"]);
		assert.deepEqual(names(listItems(CIRCUITS, { search: "japan" }, LIST_SPECS.circuits)), ["Suzuka Circuit"]);
		assert.deepEqual(
			names(listItems(CIRCUITS, { status: "active", country: "Italy" }, LIST_SPECS.circuits)),
			["Autodromo Nazionale di Monza"]
		);
	});

	it("turns down a value a filter does not know", () => {
		assert.match(listItems(TEAMS, { status: "retired" }, LIST_SPECS.teams).error, /status/);
		assert.match(listItems(DRIVERS, { champion: "false" }, LIST_SPECS.drivers).error, /champion/);
	});

	it("turns down a parameter given twice", () => {
		assert.match(listItems(DRIVERS, { team: ["mclaren", "alpine"] }, LIST_SPECS.drivers).error, /team/);
	});

	it("turns down a search longer than any name", () => {
		const search = "a".repeat(LISTS.SEARCH_MAX_LENGTH + 1);

		assert.match(listItems(DRIVERS, { search }, LIST_SPECS.drivers).error, /search/);
	});
});

describe("listItems, by page", () => {
	const MANY = Array.from({ length: LISTS.PAGE_SIZE * 2 + 5 }, (_, index) => driver("Driver", String(index + 1)));

	it("gives one page, with the total and the page count", () => {
		const { data, meta } = listItems(MANY, { page: "2" }, LIST_SPECS.drivers);

		assert.equal(data.length, LISTS.PAGE_SIZE);
		assert.equal(data[0].lastName, String(LISTS.PAGE_SIZE + 1));
		assert.deepEqual(
			{ total: meta.total, page: meta.page, pageCount: meta.pageCount, pageSize: meta.pageSize },
			{ total: MANY.length, page: 2, pageCount: 3, pageSize: LISTS.PAGE_SIZE }
		);
	});

	it("gives the last page for a page past the end, which a narrower search may leave", () => {
		const { data, meta } = listItems(MANY, { page: "9" }, LIST_SPECS.drivers);

		assert.equal(meta.page, 3);
		assert.equal(data.length, 5);
	});

	it("gives a single empty page when nothing matches", () => {
		const { data, meta } = listItems(MANY, { page: "1", search: "nobody" }, LIST_SPECS.drivers);

		assert.deepEqual(data, []);
		assert.equal(meta.total, 0);
		assert.equal(meta.pageCount, 1);
	});

	it("turns down a page that is not a whole number from 1", () => {
		for (const page of ["0", "-1", "1.5", "two", ""]) {
			assert.match(listItems(MANY, { page }, LIST_SPECS.drivers).error, /page/, page);
		}
	});

	it("counts each option under the other filters, its own left out", () => {
		const { meta } = listItems(DRIVERS, { page: "1", champion: "true", nationality: "United Kingdom" }, LIST_SPECS.drivers);

		// The nationalities of the champions, whichever is chosen
		assert.deepEqual(meta.filters.nationality, [
			{ value: "France", label: "France", count: 1 },
			{ value: "United Kingdom", label: "United Kingdom", count: 3 }
		]);
		// The current teams of the British champions, those without one last
		assert.deepEqual(meta.filters.team, [
			{ value: "mclaren", label: "McLaren", count: 1 },
			{ value: NO_CURRENT_TEAM, label: null, count: 2 }
		]);
	});

	it("keeps the chosen option, even when the other filters leave it nothing", () => {
		const { meta } = listItems(DRIVERS, { page: "1", search: "prost", team: "mclaren" }, LIST_SPECS.drivers);

		assert.deepEqual(meta.filters.team, [
			{ value: "mclaren", label: "McLaren", count: 0 },
			{ value: NO_CURRENT_TEAM, label: null, count: 1 }
		]);
	});

	it("gives no options to a list whose filters have none", () => {
		assert.deepEqual(listItems(TEAMS, { page: "1" }, LIST_SPECS.teams).meta.filters, {});
	});
});

describe("orderDrivers", () => {
	const driver = (id, lastName, currentTeam = null) => ({ id, firstName: "A", lastName, currentTeam: currentTeam && { slug: currentTeam } });

	it("puts the grid first, team by team, its best ranked driver first", () => {
		const drivers = [driver(1, "Hadjar", "red-bull"), driver(2, "Leclerc", "ferrari"), driver(3, "Verstappen", "red-bull"), driver(4, "Vettel")];
		const standings = [
			{ driverId: 1, season: 2026, position: 9 },
			{ driverId: 2, season: 2026, position: 4 },
			{ driverId: 3, season: 2026, position: 2 },
			{ driverId: 4, season: 2022, position: 12 }
		];

		assert.deepEqual(orderDrivers(drivers, standings).map(({ lastName }) => lastName), ["Leclerc", "Verstappen", "Hadjar", "Vettel"]);
	});

	it("orders the drivers without a Current team from their latest season, by their place in it", () => {
		const drivers = [driver(1, "Fangio"), driver(2, "Button"), driver(3, "Rosberg"), driver(4, "Webber")];
		const standings = [
			{ driverId: 1, season: 1957, position: 1 },
			{ driverId: 2, season: 2016, position: 15 },
			{ driverId: 3, season: 2015, position: 2 },
			{ driverId: 3, season: 2016, position: 1 },
			{ driverId: 4, season: 2009, position: 1 },
			{ driverId: 4, season: 2013, position: 7 }
		];

		assert.deepEqual(orderDrivers(drivers, standings).map(({ lastName }) => lastName), ["Rosberg", "Button", "Webber", "Fangio"]);
	});

	it("puts the drivers without a Drivers' standing last, by name", () => {
		const drivers = [driver(1, "Zanardi"), { ...driver(2, "Alesi"), firstName: "Jean" }, driver(3, "Alesi"), driver(4, "Prost")];
		const standings = [{ driverId: 4, season: 1993, position: 1 }];

		assert.deepEqual(orderDrivers(drivers, standings).map(({ id }) => id), [4, 3, 2, 1]);
	});
});

describe("orderTeams", () => {
	it("keeps the grid in its own order, then the teams that left it, the latest to leave first", () => {
		const teams = [
			{ slug: "mclaren", isActive: true },
			{ slug: "tyrrell", isActive: false, yearOfStart: 1970, yearOfEnd: 1998 },
			{ slug: "ferrari", isActive: true },
			{ slug: "toro-rosso", isActive: false, yearOfStart: 1985, yearOfEnd: 2019 },
			{ slug: "force-india", isActive: false, yearOfStart: 1991, yearOfEnd: 2019 }
		];

		assert.deepEqual(orderTeams(teams).map(({ slug }) => slug), ["mclaren", "ferrari", "force-india", "toro-rosso", "tyrrell"]);
	});
});

describe("orderCircuits", () => {
	it("puts the Active circuits first, each group by name", () => {
		const circuits = [
			{ name: "Zandvoort", isActive: true },
			{ name: "Aintree", isActive: false },
			{ name: "Albert Park", isActive: true },
			{ name: "Montjuïc", isActive: false }
		];

		assert.deepEqual(orderCircuits(circuits).map(({ name }) => name), ["Albert Park", "Zandvoort", "Aintree", "Montjuïc"]);
	});
});
