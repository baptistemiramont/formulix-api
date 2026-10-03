const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { listTeamNames, findTeamName, findTeam } = require("./teams.js");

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

describe("findTeam", () => {
	const teamNames = listTeamNames(TEAMS);

	it("links a constructor to the team that raced under it that season", () => {
		assert.deepEqual(findTeam(teamNames, { constructorId: "renault", name: "Renault" }, 2005), { name: "Renault F1 Team", slug: "alpine" });
	});

	it("leaves out a constructor of the same name from another era", () => {
		assert.deepEqual(findTeam(teamNames, { constructorId: "renault", name: "Renault" }, 1983), { name: "Renault", slug: null });
	});

	it("links every constructor a team raced under", () => {
		assert.equal(findTeam(teamNames, { constructorId: "mclaren-ford", name: "McLaren-Ford" }, 1968).slug, "mclaren");
	});

	it("leaves out a constructor Formulix does not follow", () => {
		assert.deepEqual(findTeam(teamNames, { constructorId: "brabham", name: "Brabham" }, 1983), { name: "Brabham", slug: null });
	});
});
