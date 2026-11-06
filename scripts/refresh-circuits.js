// Rebuilds the circuits and the Grands Prix they hosted from Jolpica, writes them to data/circuits.json, which the seeders load, and sends them to the API
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-circuits.js
// With --snapshot, only writes them
const fs = require("fs");
const path = require("path");
const drivers = require("../data/drivers.json");
const teams = require("../data/teams.json");
const { fetchCircuits, fetchLatestSeason, fetchRaceResults } = require("../utils/jolpica.js");
const { buildCircuits } = require("../utils/circuits.js");
const { RESOURCES_PATH } = require("../utils/constants.js");

const SNAPSHOT_PATH = path.join(__dirname, "../data/circuits.json");

/**
 * Writes the circuits to the snapshot, one Grand Prix per line to keep the file readable
 * @param {object[]} circuits - The circuits, as buildCircuits returns them
 */
function writeSnapshot(circuits) {
	const lines = circuits.map(({ grandsPrix, ...circuit }) => {
		const fields = Object.entries(circuit).map(([key, value]) => `\t\t${JSON.stringify(key)}: ${JSON.stringify(value)},`);
		const grandsPrixLines = grandsPrix.map((grandPrix) => `\t\t\t${JSON.stringify(grandPrix)}`).join(",\n");

		return `\t{\n${fields.join("\n")}\n\t\t"grandsPrix": [${grandsPrix.length ? `\n${grandsPrixLines}\n\t\t` : ""}]\n\t}`;
	});

	fs.writeFileSync(SNAPSHOT_PATH, `[\n${lines.join(",\n")}\n]\n`);
}

/**
 * Sends the circuits to the API, which replaces the ones it holds
 * @param {object[]} circuits - The circuits, as buildCircuits returns them
 * @returns {Promise<{ circuits: number[], grandsPrix: number[] }>} The counts before and after
 */
async function sendCircuits(circuits) {
	const { API_URL, REFRESH_TOKEN } = process.env;
	const response = await fetch(`${API_URL}${RESOURCES_PATH.ENDPOINTS_ROOT}/admin/circuits`, {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${REFRESH_TOKEN}`
		},
		body: JSON.stringify({ circuits })
	});
	const { message, data } = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(`The API answered ${response.status}: ${message || response.statusText}`);
	}

	return data;
}

async function main() {
	const isSnapshot = process.argv.includes("--snapshot");

	// Checked first: a refresh that cannot send would still rewrite the snapshot
	if (!isSnapshot && (!process.env.API_URL || !process.env.REFRESH_TOKEN)) {
		throw new Error("API_URL and REFRESH_TOKEN are required");
	}
	const latestSeason = await fetchLatestSeason();
	const [circuits, activeCircuits, winnerRaces, poleRaces] = await Promise.all([
		fetchCircuits(),
		fetchCircuits(latestSeason),
		fetchRaceResults("/results/1/"),
		fetchRaceResults("/grid/1/results/")
	]);

	// An empty answer would wipe the circuits out: better keep the current ones
	if (!circuits.length || !winnerRaces.length) {
		throw new Error("Jolpica answered without circuits or winners");
	}

	const builtCircuits = buildCircuits({
		circuits,
		activeCircuitIds: activeCircuits.map(({ circuitId }) => circuitId),
		winnerRaces,
		poleRaces,
		drivers,
		teams
	});
	const withoutCountryCode = builtCircuits.filter(({ countryCode }) => countryCode === null).map(({ slug, country }) => `${slug} (${country})`);

	if (withoutCountryCode.length) console.log(`⚠️  No flag for: ${withoutCountryCode.join(", ")}`);

	// Written at each refresh: a deployment seeds the snapshot, and starts from this refresh
	writeSnapshot(builtCircuits);

	if (isSnapshot) {
		console.log(`✅ ${builtCircuits.length} circuit(s) written to ${path.relative(process.cwd(), SNAPSHOT_PATH)}`);
		return;
	}

	const { circuits: [circuitsBefore, circuitsAfter], grandsPrix: [grandsPrixBefore, grandsPrixAfter] } = await sendCircuits(builtCircuits);

	console.log(`✅ ${circuitsAfter} circuit(s), before ${circuitsBefore}; ${grandsPrixAfter} Grand(s) Prix, before ${grandsPrixBefore}; ${latestSeason} calendar`);
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
