const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { listTeamNames, findTeamName, findConstructorTeam, findSeasonName, findSeasonColor, compareTeamDrivers, listTeamDrivers } = require("./teams.js");

const TEAMS = [
	{
		name: "Alpine",
		slug: "alpine",
		jolpicaIds: ["alpine"],
		yearOfStart: 1981,
		yearOfEnd: null,
		formerNames: [
			{ name: "Benetton", slug: "benetton", jolpicaIds: ["benetton"], yearOfStart: 1986, yearOfEnd: 2001 },
			{ name: "Renault F1 Team", slug: "renault-2002", jolpicaIds: ["renault"], yearOfStart: 2002, yearOfEnd: 2011 }
		]
	},
	{
		name: "McLaren",
		slug: "mclaren",
		jolpicaIds: ["mclaren", "mclaren-ford"],
		yearOfStart: 1966,
		yearOfEnd: null,
		formerNames: []
	}
];

describe("listTeamNames", () => {
	it("starts the current name the year after the last former one", () => {
		const alpine = listTeamNames(TEAMS).find(({ name }) => name === "Alpine");

		assert.deepEqual(alpine, { teamSlug: "alpine", name: "Alpine", slug: "alpine", jolpicaIds: ["alpine"], yearOfStart: 2012, yearOfEnd: null });
	});

	it("starts the current name with the team when it never changed", () => {
		const mclaren = listTeamNames(TEAMS).find(({ name }) => name === "McLaren");

		assert.equal(mclaren.yearOfStart, 1966);
	});
});

describe("findTeamName", () => {
	const teamNames = listTeamNames(TEAMS);

	it("tells which of its names a team raced under that season", () => {
		assert.equal(findTeamName(teamNames, { constructorId: "benetton", name: "Benetton" }, 1995).slug, "benetton");
		assert.equal(findTeamName(teamNames, { constructorId: "alpine", name: "Alpine F1 Team" }, 2024).slug, "alpine");
	});

	it("finds no name for a constructor Formulix does not follow", () => {
		assert.equal(findTeamName(teamNames, { constructorId: "brabham", name: "Brabham" }, 1983), null);
	});
});

describe("findConstructorTeam", () => {
	const teamNames = listTeamNames(TEAMS);

	it("links a constructor to the team that raced under it that season", () => {
		assert.deepEqual(findConstructorTeam(teamNames, { constructorId: "renault", name: "Renault" }, 2005), { name: "Renault F1 Team", slug: "alpine" });
	});

	it("leaves out a constructor of the same name from another era", () => {
		assert.deepEqual(findConstructorTeam(teamNames, { constructorId: "renault", name: "Renault" }, 1983), { name: "Renault", slug: null });
	});

	it("links every constructor a team raced under", () => {
		assert.equal(findConstructorTeam(teamNames, { constructorId: "mclaren-ford", name: "McLaren-Ford" }, 1968).slug, "mclaren");
	});

	it("leaves out a constructor Formulix does not follow", () => {
		assert.deepEqual(findConstructorTeam(teamNames, { constructorId: "brabham", name: "Brabham" }, 1983), { name: "Brabham", slug: null });
	});
});

describe("findSeasonName", () => {
	const teamDetails = [
		{ name: "Tyrrell Racing", slug: "tyrrell-racing", yearOfStart: 1970, yearOfEnd: 1998 },
		{ name: "Brawn GP", slug: "brawn-gp", yearOfStart: 2009, yearOfEnd: 2009 },
		{ name: "Mercedes", slug: "mercedes", yearOfStart: 2010, yearOfEnd: null }
	];

	it("finds the name the team raced under that season", () => {
		assert.equal(findSeasonName(teamDetails, 1971).name, "Tyrrell Racing");
		assert.equal(findSeasonName(teamDetails, 2009).name, "Brawn GP");
	});

	it("keeps the current name open to the seasons to come", () => {
		assert.equal(findSeasonName(teamDetails, 2026).name, "Mercedes");
	});

	it("finds none for a season the team raced under none of them", () => {
		assert.equal(findSeasonName(teamDetails, 2003), undefined);
	});
});

describe("findSeasonColor", () => {
	const mercedes = {
		slug: "mercedes",
		color: "27F4D2",
		TeamDetails: [
			{ name: "Tyrrell Racing", slug: "tyrrell-racing", yearOfStart: 1970, yearOfEnd: 1998 },
			{ name: "Mercedes", slug: "mercedes", yearOfStart: 2010, yearOfEnd: null }
		]
	};

	it("gives the team's colour under its current name", () => {
		assert.equal(findSeasonColor(mercedes, 2026), "27F4D2");
	});

	it("gives none under a former name, whose colour Formulix does not know", () => {
		assert.equal(findSeasonColor(mercedes, 1971), null);
	});

	it("keeps the team's colour when no name spans the season", () => {
		assert.equal(findSeasonColor(mercedes, 2003), "27F4D2");
	});
});

describe("compareTeamDrivers", () => {
	const driver = (lastName, firstSeason, lastSeason) => ({ lastName, firstSeason, lastSeason });

	it("puts the latest to race for the team first", () => {
		assert.deepEqual([driver("Senna", 1988, 1993), driver("Norris", 2019, 2026)].sort(compareTeamDrivers).map(({ lastName }) => lastName), ["Norris", "Senna"]);
	});

	it("puts the latest arrival first among those who left the same season", () => {
		assert.deepEqual([driver("Prost", 1984, 1989), driver("Senna", 1988, 1989)].sort(compareTeamDrivers).map(({ lastName }) => lastName), ["Senna", "Prost"]);
	});

	it("orders by name the drivers of the very same seasons", () => {
		assert.deepEqual([driver("Hulme", 1968, 1974), driver("Clark", 1968, 1974)].sort(compareTeamDrivers).map(({ lastName }) => lastName), ["Clark", "Hulme"]);
	});

	it("puts last the drivers without a season with the team", () => {
		assert.equal([driver("Unknown", null, null), driver("Bruce", 1966, 1970)].sort(compareTeamDrivers)[1].lastName, "Unknown");
	});
});

describe("listTeamDrivers", () => {
	const RED_BULL = { name: "Red Bull", slug: "red-bull", color: "#4781D7" };
	const driver = (id, lastName, currentTeam = null) => ({ id, firstName: "A", lastName, slug: lastName.toLowerCase(), avatar: `${lastName.toLowerCase()}.webp`, Team: currentTeam });
	// Racing Bulls under two of its names: Verstappen raced under the first one only, yet both list him
	const TEAM_DETAILS = [
		{ slug: "toro-rosso", Drivers: [driver(1, "Vettel"), driver(2, "Verstappen", RED_BULL), driver(4, "Bourdais")] },
		{ slug: "rb", Drivers: [driver(3, "Lawson", { name: "Racing Bulls", slug: "rb", color: "#6C98FF" }), driver(2, "Verstappen", RED_BULL)] }
	];
	const TEAM_SEASONS = new Map([[1, { firstSeason: 2007, lastSeason: 2008 }], [2, { firstSeason: 2015, lastSeason: 2016 }], [3, { firstSeason: 2025, lastSeason: 2026 }]]);

	it("lists each driver once, whichever of the team's names they raced under, the latest to race for it first", () => {
		assert.deepEqual(listTeamDrivers(TEAM_DETAILS, ["lawson"], TEAM_SEASONS).map(({ slug }) => slug), ["lawson", "verstappen", "vettel", "bourdais"]);
	});

	it("tells the team's current drivers and where the others race now", () => {
		const drivers = listTeamDrivers(TEAM_DETAILS, ["lawson"], TEAM_SEASONS).map(({ slug, isCurrentDriver, currentTeam }) => ({ slug, isCurrentDriver, currentTeam }));

		assert.deepEqual(drivers, [
			{ slug: "lawson", isCurrentDriver: true, currentTeam: { name: "Racing Bulls", slug: "rb", color: "#6C98FF" } },
			{ slug: "verstappen", isCurrentDriver: false, currentTeam: RED_BULL },
			{ slug: "vettel", isCurrentDriver: false, currentTeam: null },
			{ slug: "bourdais", isCurrentDriver: false, currentTeam: null }
		]);
	});

	it("gives each driver their seasons with the team, none to a driver without a Drivers' standing", () => {
		const seasons = listTeamDrivers(TEAM_DETAILS, [], TEAM_SEASONS).map(({ slug, firstSeason, lastSeason }) => [slug, firstSeason, lastSeason]);

		assert.deepEqual(seasons, [["lawson", 2025, 2026], ["verstappen", 2015, 2016], ["vettel", 2007, 2008], ["bourdais", null, null]]);
	});
});
