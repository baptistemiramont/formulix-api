const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { buildCircuits, computeCircuitRecord, isValidCircuit, toCircuitRow, fromGrandPrixRow, listDriverWinsAndPoles, listTeamWinsAndPoles } = require("./circuits.js");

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
	const describe = (jolpicaId) => ({ jolpicaId, name: jolpicaId, slug: null, team: { name: "Ferrari", slug: "ferrari" } });

	return {
		season,
		round: 1,
		name,
		pole: poleId ? describe(poleId) : null,
		winners: winnerIds.map(describe)
	};
}

describe("buildCircuits", () => {
	const circuits = [
		{ circuitId: "red_bull_ring", circuitName: "Red Bull Ring", Location: { lat: "47.2197", long: "14.7647", locality: "Spielberg", country: "Austria" } },
		{ circuitId: "aintree", circuitName: "Aintree", Location: { lat: "53.4769", long: "-2.94056", locality: "Liverpool", country: "UK" } },
		{ circuitId: "madring", circuitName: "Madring", Location: { lat: "40.4652", long: "-3.6162", locality: "Madrid", country: "Spain" } },
		{ circuitId: "atlantis", circuitName: "Atlantis Ring", Location: { lat: "0", long: "0", locality: "Atlantis", country: "Atlantis" } }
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
			result("1", "brooks", "Tony", "Brooks", "vanwall", "Vanwall"),
			result("1", "moss", "Stirling", "Moss", "vanwall", "Vanwall")
		]),
		race("red_bull_ring", "2005", "9", "Austrian Grand Prix", [
			result("2", "alonso", "Fernando", "Alonso", "renault", "Renault"),
			result("2", "alonso", "Fernando", "Alonso", "renault", "Renault")
		])
	];
	const built = buildCircuits({ circuits, activeCircuitIds: ["red_bull_ring", "madring"], winnerRaces, poleRaces, drivers: DRIVERS, teams: TEAMS });
	const [redBullRing, aintree, madring, atlantis] = built;

	it("describes the circuit with a slug and a spelled out country", () => {
		const { grandsPrix, ...circuit } = aintree;

		assert.equal(grandsPrix.length, 1);
		assert.deepEqual(circuit, {
			slug: "aintree",
			name: "Aintree",
			locality: "Liverpool",
			country: "United Kingdom",
			countryCode: "gb",
			latitude: 53.4769,
			longitude: -2.94056,
			isActive: false
		});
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

	it("gives the pole position to the driver first on the grid, even listed twice, and to the team of their car", () => {
		assert.deepEqual(redBullRing.grandsPrix[0].pole, {
			jolpicaId: "alonso",
			name: "Fernando Alonso",
			slug: "fernando-alonso",
			team: { name: "Renault F1 Team", slug: "alpine" }
		});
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
		latitude: 43.7347,
		longitude: 7.42056,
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

	it("rejects a circuit without its position or placed off the globe", () => {
		assert.equal(isValidCircuit({ ...circuit, latitude: undefined }), false);
		assert.equal(isValidCircuit({ ...circuit, longitude: "7.42056" }), false);
		assert.equal(isValidCircuit({ ...circuit, latitude: 91 }), false);
		assert.equal(isValidCircuit({ ...circuit, longitude: -181 }), false);
		assert.equal(isValidCircuit({ ...circuit, latitude: Number.NaN }), false);
	});

	it("rejects a Grand Prix without winner or with a malformed season", () => {
		assert.equal(isValidCircuit({ ...circuit, grandsPrix: [{ ...circuit.grandsPrix[0], winners: [] }] }), false);
		assert.equal(isValidCircuit({ ...circuit, grandsPrix: [{ ...circuit.grandsPrix[0], season: "2024" }] }), false);
	});

	it("rejects a winner without team", () => {
		const [winner] = circuit.grandsPrix[0].winners;

		assert.equal(isValidCircuit({ ...circuit, grandsPrix: [{ ...circuit.grandsPrix[0], winners: [{ ...winner, team: null }] }] }), false);
	});

	it("rejects a pole position without team", () => {
		const { pole } = circuit.grandsPrix[0];

		assert.equal(isValidCircuit({ ...circuit, grandsPrix: [{ ...circuit.grandsPrix[0], pole: { ...pole, team: undefined } }] }), false);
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

/**
 * Builds a Grand Prix as fromGrandPrixRow returns it, with its circuit
 * @param {number} season - The season
 * @param {number} round - The round
 * @param {{ slug: string, team: string }[]} winners - The winners, each with the slug of their team
 * @param {{ slug: string, team: string }|null} pole - The driver on pole position, with the slug of their team
 * @returns {object} The Grand Prix
 */
function raced(season, round, winners, pole = null) {
	const describe = ({ slug, team }) => ({ jolpicaId: slug, name: slug, slug, team: { name: team, slug: team } });

	return {
		season,
		round,
		name: `Grand Prix ${round}`,
		circuit: { name: "Circuit de Monaco", slug: "monaco", countryCode: "mc" },
		pole: pole && describe(pole),
		winners: winners.map(describe)
	};
}

describe("listDriverWinsAndPoles", () => {
	const hamilton = { slug: "lewis-hamilton", team: "mercedes" };
	const rosberg = { slug: "nico-rosberg", team: "mercedes" };
	const grandsPrix = [
		raced(2014, 1, [rosberg], hamilton),
		raced(2014, 2, [hamilton], hamilton),
		raced(2008, 5, [{ slug: "lewis-hamilton", team: "mclaren" }], rosberg),
		raced(2014, 3, [rosberg], rosberg)
	];
	const { grandPrixWins, polePositions, winsAndPoles } = listDriverWinsAndPoles(grandsPrix, "lewis-hamilton");

	it("counts the driver's Grand Prix wins and Pole positions", () => {
		assert.equal(grandPrixWins, 2);
		assert.equal(polePositions, 2);
	});

	it("lists once each Grand Prix won or started from pole position, the latest first, with the team of the car", () => {
		assert.deepEqual(winsAndPoles.map(({ season, round, team, isWin, isPole }) => [season, round, team.slug, isWin, isPole]), [
			[2014, 2, "mercedes", true, true],
			[2014, 1, "mercedes", false, true],
			[2008, 5, "mclaren", true, false]
		]);
	});

	it("keeps each Grand Prix's name and circuit", () => {
		assert.equal(winsAndPoles[0].name, "Grand Prix 2");
		assert.deepEqual(winsAndPoles[0].circuit, { name: "Circuit de Monaco", slug: "monaco", countryCode: "mc" });
	});

	it("credits a shared win to every driver of the car", () => {
		const shared = [raced(1957, 5, [{ slug: "tony-brooks", team: "vanwall" }, { slug: "stirling-moss", team: "vanwall" }])];

		assert.equal(listDriverWinsAndPoles(shared, "stirling-moss").grandPrixWins, 1);
	});

	it("lists nothing for a driver who never won nor started first", () => {
		assert.deepEqual(listDriverWinsAndPoles(grandsPrix, "jean-eric-vergne"), { grandPrixWins: 0, polePositions: 0, winsAndPoles: [] });
	});
});

describe("listTeamWinsAndPoles", () => {
	const grandsPrix = [
		raced(2009, 1, [{ slug: "jenson-button", team: "mercedes" }], { slug: "jenson-button", team: "mercedes" }),
		raced(2009, 2, [{ slug: "sebastian-vettel", team: "red-bull" }], { slug: "jenson-button", team: "mercedes" }),
		raced(2009, 3, [{ slug: "rubens-barrichello", team: "mercedes" }], { slug: "sebastian-vettel", team: "red-bull" }),
		raced(2010, 1, [{ slug: "sebastian-vettel", team: "red-bull" }], null)
	];
	const { grandPrixWins, polePositions, winsAndPoles } = listTeamWinsAndPoles(grandsPrix, "mercedes");

	it("counts the team's Grand Prix wins and Pole positions", () => {
		assert.equal(grandPrixWins, 2);
		assert.equal(polePositions, 2);
	});

	it("names the team's winners and driver on pole position, the latest Grand Prix first", () => {
		assert.deepEqual(winsAndPoles.map(({ round, winners, pole }) => [round, winners.map(({ slug }) => slug), pole?.slug ?? null]), [
			[3, ["rubens-barrichello"], null],
			[2, [], "jenson-button"],
			[1, ["jenson-button"], "jenson-button"]
		]);
	});

	it("gives a shared win to its team once", () => {
		const shared = [raced(1957, 5, [{ slug: "tony-brooks", team: "vanwall" }, { slug: "stirling-moss", team: "vanwall" }])];
		const { grandPrixWins: wins, winsAndPoles: [won] } = listTeamWinsAndPoles(shared, "vanwall");

		assert.equal(wins, 1);
		assert.deepEqual(won.winners, [{ name: "tony-brooks", slug: "tony-brooks" }, { name: "stirling-moss", slug: "stirling-moss" }]);
	});

	it("counts no pole position at a Grand Prix whose pole position is unknown", () => {
		assert.equal(listTeamWinsAndPoles(grandsPrix, "red-bull").polePositions, 1);
	});
});
