const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { listTeamNames, findTeam, buildCircuits, computeCircuitRecord, isValidCircuit, toCircuitRow, fromGrandPrixRow } = require("./circuits.js");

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

const DRIVERS = [
	{ slug: "fernando-alonso", jolpicaId: "alonso" }
];

/**
 * Builds a driver as Jolpica returns it
 * @param {string} driverId - The driver's Jolpica id
 * @param {string} givenName - The driver's given name
 * @param {string} familyName - The driver's family name
 * @returns {object} The driver
 */
function driver(driverId, givenName, familyName) {
	return { driverId, givenName, familyName };
}

/**
 * Builds a race as Jolpica returns it, with the given results only
 * @param {string} circuitId - The circuit's Jolpica id
 * @param {string} season - The season
 * @param {string} round - The round
 * @param {string} raceName - The Grand Prix name
 * @param {object[]} results - The results
 * @returns {object} The race
 */
function race(circuitId, season, round, raceName, results) {
	return { season, round, raceName, Circuit: { circuitId }, Results: results };
}

/**
 * Builds a Grand Prix as buildCircuits returns it
 * @param {number} season - The season
 * @param {string} name - The Grand Prix name
 * @param {string[]} winnerIds - The Jolpica ids of the winners
 * @param {string|null} poleId - The Jolpica id of the driver on pole position
 * @returns {object} The Grand Prix
 */
function grandPrix(season, name, winnerIds, poleId = null) {
	const describe = (jolpicaId) => ({ jolpicaId, name: jolpicaId, slug: null });

	return {
		season,
		round: 1,
		name,
		pole: poleId ? describe(poleId) : null,
		winners: winnerIds.map((jolpicaId) => ({ ...describe(jolpicaId), team: { name: "Ferrari", slug: "ferrari" } }))
	};
}

describe("listTeamNames", () => {
	it("starts the current name the year after the last former one", () => {
		const alpine = listTeamNames(TEAMS).find(({ name }) => name === "Alpine");

		assert.deepEqual(alpine, { teamSlug: "alpine", name: "Alpine", jolpicaIds: ["alpine"], yearOfStart: 2012, yearOfEnd: null });
	});

	it("starts the current name with the team when it never changed", () => {
		const mclaren = listTeamNames(TEAMS).find(({ name }) => name === "McLaren");

		assert.equal(mclaren.yearOfStart, 1966);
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

describe("buildCircuits", () => {
	const circuits = [
		{ circuitId: "red_bull_ring", circuitName: "Red Bull Ring", Location: { locality: "Spielberg", country: "Austria" } },
		{ circuitId: "aintree", circuitName: "Aintree", Location: { locality: "Liverpool", country: "UK" } },
		{ circuitId: "madring", circuitName: "Madring", Location: { locality: "Madrid", country: "Spain" } },
		{ circuitId: "atlantis", circuitName: "Atlantis Ring", Location: { locality: "Atlantis", country: "Atlantis" } }
	];
	const result = (position, driverId, givenName, familyName, constructorId, constructorName) => ({
		position,
		Driver: driver(driverId, givenName, familyName),
		Constructor: { constructorId, name: constructorName }
	});
	const winnerRaces = [
		race("red_bull_ring", "2006", "9", "Austrian Grand Prix", [result("1", "alonso", "Fernando", "Alonso", "renault", "Renault")]),
		race("red_bull_ring", "2005", "9", "Austrian Grand Prix", [result("1", "alonso", "Fernando", "Alonso", "renault", "Renault")]),
		race("aintree", "1957", "5", "British Grand Prix", [
			result("1", "brooks", "Tony", "Brooks", "vanwall", "Vanwall"),
			result("1", "moss", "Stirling", "Moss", "vanwall", "Vanwall")
		])
	];
	const poleRaces = [
		race("aintree", "1957", "5", "British Grand Prix", [
			{ Driver: driver("brooks", "Tony", "Brooks") },
			{ Driver: driver("moss", "Stirling", "Moss") }
		]),
		race("red_bull_ring", "2005", "9", "Austrian Grand Prix", [
			{ Driver: driver("alonso", "Fernando", "Alonso") },
			{ Driver: driver("alonso", "Fernando", "Alonso") }
		])
	];
	const built = buildCircuits({ circuits, activeCircuitIds: ["red_bull_ring", "madring"], winnerRaces, poleRaces, drivers: DRIVERS, teams: TEAMS });
	const [redBullRing, aintree, madring, atlantis] = built;

	it("describes the circuit with a slug and a spelled out country", () => {
		const { grandsPrix, ...circuit } = aintree;

		assert.equal(grandsPrix.length, 1);
		assert.deepEqual(circuit, { slug: "aintree", name: "Aintree", locality: "Liverpool", country: "United Kingdom", countryCode: "gb", isActive: false });
		assert.equal(redBullRing.slug, "red-bull-ring");
	});

	it("keeps a country without a known code", () => {
		assert.equal(atlantis.country, "Atlantis");
		assert.equal(atlantis.countryCode, null);
	});

	it("marks the circuits of the latest season active, raced there yet or not", () => {
		assert.equal(redBullRing.isActive, true);
		assert.equal(madring.isActive, true);
		assert.deepEqual(madring.grandsPrix, []);
	});

	it("puts the Grands Prix in season order", () => {
		assert.deepEqual(redBullRing.grandsPrix.map(({ season }) => season), [2005, 2006]);
	});

	it("links the winner and their team when Formulix follows them", () => {
		assert.deepEqual(redBullRing.grandsPrix[0].winners, [
			{ jolpicaId: "alonso", name: "Fernando Alonso", slug: "fernando-alonso", team: { name: "Renault F1 Team", slug: "alpine" } }
		]);
	});

	it("credits a shared win to every driver of the car", () => {
		assert.deepEqual(aintree.grandsPrix[0].winners.map(({ name }) => name), ["Tony Brooks", "Stirling Moss"]);
		assert.deepEqual(aintree.grandsPrix[0].winners[0].team, { name: "Vanwall", slug: null });
	});

	it("gives the pole position to the driver first on the grid, even listed twice", () => {
		assert.deepEqual(redBullRing.grandsPrix[0].pole, { jolpicaId: "alonso", name: "Fernando Alonso", slug: "fernando-alonso" });
	});

	it("leaves the pole position unknown when drivers shared the car first on the grid", () => {
		assert.equal(aintree.grandsPrix[0].pole, null);
	});

	it("leaves the pole position unknown when the grid is missing", () => {
		assert.equal(redBullRing.grandsPrix[1].pole, null);
	});

	it("builds circuits every one of which passes the refresh check", () => {
		assert.ok(built.every(isValidCircuit));
	});
});

describe("computeCircuitRecord", () => {
	it("counts the Grands Prix and their seasons", () => {
		const record = computeCircuitRecord([grandPrix(1980, "Italian Grand Prix", ["piquet"]), grandPrix(2006, "San Marino Grand Prix", ["schumacher"])]);

		assert.equal(record.grandsPrixCount, 2);
		assert.equal(record.firstSeason, 1980);
		assert.equal(record.lastSeason, 2006);
	});

	it("lists every Grand Prix name once, in the order the circuit first hosted them", () => {
		const record = computeCircuitRecord([
			grandPrix(1980, "Italian Grand Prix", ["piquet"]),
			grandPrix(1981, "San Marino Grand Prix", ["piquet"]),
			grandPrix(1982, "San Marino Grand Prix", ["pironi"]),
			grandPrix(2020, "Emilia Romagna Grand Prix", ["hamilton"])
		]);

		assert.deepEqual(record.grandPrixNames, ["Italian Grand Prix", "San Marino Grand Prix", "Emilia Romagna Grand Prix"]);
	});

	it("finds the driver with the most wins and the most pole positions", () => {
		const record = computeCircuitRecord([
			grandPrix(1987, "Monaco Grand Prix", ["senna"], "mansell"),
			grandPrix(1989, "Monaco Grand Prix", ["senna"], "senna"),
			grandPrix(1990, "Monaco Grand Prix", ["prost"], "senna")
		]);

		assert.deepEqual(record.mostWins, { count: 2, drivers: [{ name: "senna", slug: null }] });
		assert.deepEqual(record.mostPoles, { count: 2, drivers: [{ name: "senna", slug: null }] });
	});

	it("keeps every driver tied for the most wins", () => {
		const record = computeCircuitRecord([grandPrix(1951, "Spanish Grand Prix", ["fangio"]), grandPrix(1954, "Spanish Grand Prix", ["hawthorn"])]);

		assert.deepEqual(record.mostWins, { count: 1, drivers: [{ name: "fangio", slug: null }, { name: "hawthorn", slug: null }] });
	});

	it("counts a shared win for each of its drivers", () => {
		const record = computeCircuitRecord([grandPrix(1957, "British Grand Prix", ["brooks", "moss"]), grandPrix(1955, "British Grand Prix", ["moss"])]);

		assert.deepEqual(record.mostWins, { count: 2, drivers: [{ name: "moss", slug: null }] });
	});

	it("has no season nor leader for a circuit not raced yet", () => {
		assert.deepEqual(computeCircuitRecord([]), {
			grandsPrixCount: 0,
			firstSeason: null,
			lastSeason: null,
			grandPrixNames: [],
			mostWins: null,
			mostPoles: null
		});
	});
});

describe("isValidCircuit", () => {
	const circuit = {
		slug: "monaco",
		name: "Circuit de Monaco",
		locality: "Monte-Carlo",
		country: "Monaco",
		countryCode: "mc",
		isActive: true,
		grandsPrix: [grandPrix(2024, "Monaco Grand Prix", ["leclerc"], "leclerc")]
	};

	it("accepts a well formed circuit", () => {
		assert.equal(isValidCircuit(circuit), true);
		assert.equal(isValidCircuit({ ...circuit, countryCode: null, grandsPrix: [] }), true);
	});

	it("rejects a circuit without slug or with a malformed country code", () => {
		assert.equal(isValidCircuit({ ...circuit, slug: "" }), false);
		assert.equal(isValidCircuit({ ...circuit, countryCode: "MCO" }), false);
		assert.equal(isValidCircuit(null), false);
	});

	it("rejects a Grand Prix without winner or with a malformed season", () => {
		assert.equal(isValidCircuit({ ...circuit, grandsPrix: [{ ...circuit.grandsPrix[0], winners: [] }] }), false);
		assert.equal(isValidCircuit({ ...circuit, grandsPrix: [{ ...circuit.grandsPrix[0], season: "2024" }] }), false);
	});

	it("rejects a winner without team", () => {
		const [winner] = circuit.grandsPrix[0].winners;

		assert.equal(isValidCircuit({ ...circuit, grandsPrix: [{ ...circuit.grandsPrix[0], winners: [{ ...winner, team: null }] }] }), false);
	});
});

describe("toCircuitRow and fromGrandPrixRow", () => {
	it("gets the Grands Prix back as they were stored", () => {
		const grandsPrix = [grandPrix(1957, "British Grand Prix", ["brooks", "moss"], "moss"), grandPrix(2024, "British Grand Prix", ["hamilton"])];
		const row = toCircuitRow({ slug: "silverstone", grandsPrix });

		assert.equal(row.slug, "silverstone");
		assert.deepEqual(row.grandsPrix.map(fromGrandPrixRow), grandsPrix);
	});
});
