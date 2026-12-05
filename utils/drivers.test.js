const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { toDriverSlug, groupRacesByDriver, listRaceResultDrivers, addNewDrivers, findCurrentTeams, listDriverTeamNames, isValidDriver, setAsideWithoutNationality } = require("./drivers.js");
const { listTeamNames } = require("./teams.js");

const TEAMS = [
	{
		name: "Racing Bulls",
		slug: "rb",
		jolpicaIds: ["rb"],
		yearOfStart: 1985,
		yearOfEnd: null,
		formerNames: [
			{ name: "Toro Rosso", slug: "toro-rosso", jolpicaIds: ["toro_rosso"], yearOfStart: 2006, yearOfEnd: 2019 }
		]
	},
	{
		name: "Red Bull Racing",
		slug: "red-bull",
		jolpicaIds: ["red_bull"],
		yearOfStart: 1997,
		yearOfEnd: null,
		formerNames: []
	}
];

const DRIVERS = {
	gasly: { driverId: "gasly", givenName: "Pierre", familyName: "Gasly", nationality: "French", dateOfBirth: "1996-02-07" },
	hulkenberg: { driverId: "hulkenberg", givenName: "Nico", familyName: "Hülkenberg", nationality: "German", dateOfBirth: "1987-08-19" },
	vergne: { driverId: "vergne", givenName: "Jean-Éric", familyName: "Vergne", nationality: "French", dateOfBirth: "1990-04-25" },
	ecclestone: { driverId: "ecclestone", givenName: "Bernie", familyName: "Ecclestone", nationality: "British", dateOfBirth: "1930-10-28" },
	jos: { driverId: "verstappen", givenName: "Jos", familyName: "Verstappen", nationality: "Dutch", dateOfBirth: "1972-03-04" }
};

/**
 * Builds a race result as Jolpica returns it
 * @param {object} driver - The driver, as Jolpica returns them
 * @param {string} constructorId - The constructor's Jolpica id
 * @param {string} positionText - The classification ("1", "R", "W", "F"...)
 * @param {string} laps - The laps covered
 * @returns {object} The result
 */
function result(driver, constructorId, positionText = "10", laps = "57") {
	return { positionText, laps, Driver: driver, Constructor: { constructorId, name: constructorId } };
}

/**
 * Builds a race as Jolpica returns it, with all its results
 * @param {string} season - The season
 * @param {string} round - The round
 * @param {object[]} results - The results
 * @returns {object} The race
 */
function race(season, round, results) {
	return { season, round, raceName: `Grand Prix ${round}`, Results: results };
}

describe("toDriverSlug", () => {
	it("folds accents and drops apostrophes", () => {
		assert.equal(toDriverSlug("Jérôme d'Ambrosio"), "jerome-dambrosio");
	});

	it("spells out the letters no accent removal folds", () => {
		assert.equal(toDriverSlug("Tom Belsø"), "tom-belso");
	});

	it("keeps a suffix without its dot", () => {
		assert.equal(toDriverSlug("Nelson Piquet Jr."), "nelson-piquet-jr");
	});
});

describe("groupRacesByDriver", () => {
	it("gives each driver their races in season order, with their own result only", () => {
		const racesByDriver = groupRacesByDriver([
			race("2019", "2", [result(DRIVERS.gasly, "red_bull")]),
			race("2019", "1", [result(DRIVERS.hulkenberg, "renault"), result(DRIVERS.gasly, "red_bull")])
		]);

		assert.deepEqual(racesByDriver.get("gasly").map(({ round, Results }) => [round, Results.length]), [["1", 1], ["2", 1]]);
		assert.equal(racesByDriver.get("hulkenberg").length, 1);
	});

	it("keeps a race once for a driver who shared several cars", () => {
		const racesByDriver = groupRacesByDriver([
			race("1955", "1", [result(DRIVERS.jos, "maserati", "3"), result(DRIVERS.jos, "maserati", "6")])
		]);

		assert.equal(racesByDriver.get("verstappen").length, 1);
		assert.deepEqual(racesByDriver.get("verstappen")[0].Results.map(({ positionText }) => positionText), ["3", "6"]);
	});
});

describe("listRaceResultDrivers", () => {
	const racesByDriver = groupRacesByDriver([
		race("1958", "1", [result(DRIVERS.ecclestone, "connaught", "F", "0")]),
		race("1994", "1", [result(DRIVERS.jos, "benetton")]),
		race("2012", "1", [result(DRIVERS.vergne, "toro_rosso"), result(DRIVERS.hulkenberg, "force_india")])
	]);
	const drivers = [
		{ firstName: "Nico", lastName: "Hulkenberg", slug: "nico-hulkenberg", jolpicaId: "hulkenberg", nationality: "Germany" }
	];

	it("leaves out a driver without any GP start", () => {
		const slugs = listRaceResultDrivers({ racesByDriver, drivers }).map(({ slug }) => slug);

		assert.equal(slugs.includes("bernie-ecclestone"), false);
	});

	it("keeps a driver whose only GP start is a withdrawal after a lap covered", () => {
		const withdrawn = groupRacesByDriver([race("1974", "15", [result(DRIVERS.ecclestone, "surtees", "W", "25")])]);

		assert.deepEqual(listRaceResultDrivers({ racesByDriver: withdrawn, drivers: [] }).map(({ slug }) => slug), ["bernie-ecclestone"]);
	});

	it("keeps the name, slug and Nationality written in data/drivers.json", () => {
		const hulkenberg = listRaceResultDrivers({ racesByDriver, drivers }).find(({ jolpicaId }) => jolpicaId === "hulkenberg");

		assert.deepEqual(hulkenberg, { jolpicaId: "hulkenberg", slug: "nico-hulkenberg", firstName: "Nico", lastName: "Hulkenberg", nationality: "Germany" });
	});

	it("takes a new driver's name and Nationality from Jolpica", () => {
		const vergne = listRaceResultDrivers({ racesByDriver, drivers }).find(({ jolpicaId }) => jolpicaId === "vergne");

		assert.deepEqual(vergne, { jolpicaId: "vergne", slug: "jean-eric-vergne", firstName: "Jean-Éric", lastName: "Vergne", nationality: "France" });
	});

	it("gives a slug already taken the driver's year of birth", () => {
		const jos = listRaceResultDrivers({ racesByDriver, drivers: [...drivers, { slug: "jos-verstappen", jolpicaId: "jos_namesake" }] })
			.find(({ jolpicaId }) => jolpicaId === "verstappen");

		assert.equal(jos.slug, "jos-verstappen-1972");
	});

	it("lists the drivers in the order of their first GP start", () => {
		assert.deepEqual(listRaceResultDrivers({ racesByDriver, drivers }).map(({ jolpicaId }) => jolpicaId), ["verstappen", "hulkenberg", "vergne"]);
	});
});

describe("addNewDrivers", () => {
	const drivers = [{ slug: "pierre-gasly", jolpicaId: "gasly" }, { slug: "jos-verstappen", jolpicaId: "verstappen" }];

	it("names a driver data/drivers.json does not list, once, after the listed ones", () => {
		assert.deepEqual(addNewDrivers(drivers, [DRIVERS.gasly, DRIVERS.vergne, DRIVERS.vergne]), [...drivers, { jolpicaId: "vergne", slug: "jean-eric-vergne" }]);
	});

	it("gives a taken slug the driver's year of birth, as the drivers' refresh does", () => {
		const namesake = { driverId: "verstappen_jr", givenName: "Jos", familyName: "Verstappen", dateOfBirth: "1997-09-30" };

		assert.deepEqual(addNewDrivers(drivers, [namesake]).at(-1), { jolpicaId: "verstappen_jr", slug: "jos-verstappen-1997" });
	});
});

describe("findCurrentTeams", () => {
	const teamNames = listTeamNames(TEAMS);
	const races = [
		race("2026", "18", [result(DRIVERS.gasly, "rb"), result(DRIVERS.hulkenberg, "rb", "W", "0")]),
		race("2026", "2", [result(DRIVERS.vergne, "red_bull")]),
		race("2025", "24", [result(DRIVERS.jos, "red_bull")])
	];

	it("gives each driver of the latest Grand Prix the team they raced for", () => {
		assert.equal(findCurrentTeams(races, teamNames).get("gasly"), "rb");
	});

	it("gives none to a driver who did not start it, nor to one of an earlier Grand Prix", () => {
		const currentTeams = findCurrentTeams(races, teamNames);

		assert.equal(currentTeams.has("hulkenberg"), false);
		assert.equal(currentTeams.has("vergne"), false);
	});

	it("gives a driver who withdrew after a lap covered the team they raced for", () => {
		const currentTeams = findCurrentTeams([race("2026", "18", [result(DRIVERS.hulkenberg, "rb", "W", "12")])], listTeamNames(TEAMS));

		assert.equal(currentTeams.get("hulkenberg"), "rb");
	});
});

describe("listDriverTeamNames", () => {
	const teamNames = listTeamNames(TEAMS);

	it("lists the names in the order the driver first raced under them", () => {
		const races = groupRacesByDriver([
			race("2017", "14", [result(DRIVERS.gasly, "toro_rosso")]),
			race("2019", "1", [result(DRIVERS.gasly, "red_bull")]),
			race("2019", "13", [result(DRIVERS.gasly, "toro_rosso")]),
			race("2020", "1", [result(DRIVERS.gasly, "alphatauri")])
		]).get("gasly");

		assert.deepEqual(listDriverTeamNames(races, teamNames), ["toro-rosso", "red-bull"]);
	});

	it("leaves out a team the driver only entered", () => {
		const races = groupRacesByDriver([race("2026", "1", [result(DRIVERS.hulkenberg, "rb", "W", "0")])]).get("hulkenberg");

		assert.deepEqual(listDriverTeamNames(races, teamNames), []);
	});
});

describe("isValidDriver", () => {
	const driver = {
		slug: "jean-eric-vergne",
		firstName: "Jean-Éric",
		lastName: "Vergne",
		nationality: "France",
		currentTeam: null,
		teamNames: ["toro-rosso"],
		podiums: 0,
		gpStarts: 58,
		worldTitles: 0,
		fastestLaps: 0,
		retirements: 13,
		bestFinish: { position: 6, count: 2 },
		firsts: {
			start: { season: 2012, round: 1, name: "Australian Grand Prix", circuit: { name: "Albert Park Grand Prix Circuit", slug: "albert-park", countryCode: "au" } },
			podium: null
		},
		recentForm: null,
		raceNumber: 25,
		code: "VER",
		dateOfBirth: "1990-04-25",
		wikipediaUrl: "https://en.wikipedia.org/wiki/Jean-%C3%89ric_Vergne"
	};

	it("accepts a driver with their Figures, career, identity and Team names", () => {
		assert.equal(isValidDriver(driver), true);
	});

	it("turns down a driver without a Nationality", () => {
		assert.equal(isValidDriver({ ...driver, nationality: null }), false);
	});

	it("turns down a driver without their career", () => {
		assert.equal(isValidDriver({ ...driver, retirements: undefined }), false);
		assert.equal(isValidDriver({ ...driver, firsts: undefined }), false);
	});

	it("turns down Team names that are not slugs", () => {
		assert.equal(isValidDriver({ ...driver, teamNames: [{ slug: "toro-rosso" }] }), false);
	});
});

describe("setAsideWithoutNationality", () => {
	const drivers = [
		{ slug: "oliver-bearman", nationality: "United Kingdom" },
		{ slug: "rafael-camara", nationality: null }
	];
	const standings = [
		{ slug: "oliver-bearman", standings: [{ season: 2026, position: 13 }] },
		{ slug: "rafael-camara", standings: [{ season: 2026, position: 22 }] }
	];

	it("keeps the drivers with a Nationality, and their standings", () => {
		const kept = setAsideWithoutNationality(drivers, standings);

		assert.deepEqual(kept.drivers.map(({ slug }) => slug), ["oliver-bearman"]);
		assert.deepEqual(kept.standings.map(({ slug }) => slug), ["oliver-bearman"]);
	});

	it("names the drivers set aside without a Nationality", () => {
		assert.deepEqual(setAsideWithoutNationality(drivers, standings).withoutNationality, ["rafael-camara"]);
	});

	it("sets aside an empty Nationality too", () => {
		assert.deepEqual(setAsideWithoutNationality([{ slug: "rafael-camara", nationality: "" }], []).withoutNationality, ["rafael-camara"]);
	});
});
