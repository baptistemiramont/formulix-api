// Rebuilds the circuits and the Grands Prix they hosted from Jolpica, writes them to data/circuits.json, which the seeders load, and sends them to the API
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-circuits.js
// With --snapshot, only writes them
const path = require("path");
const drivers = require("../data/drivers.json");
const teams = require("../data/teams.json");
const { fetchCircuits, fetchLatestSeason, fetchRaceResults } = require("../utils/jolpica.js");
const { runRefresh, sendRefresh } = require("../utils/admin.js");
const { buildCircuits } = require("../utils/circuits.js");
const { writeSnapshot } = require("../utils/snapshots.js");

const SNAPSHOT_PATH = path.join(__dirname, "../data/circuits.json");

async function main({ isSnapshot }) {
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

	// Written at each refresh, one Grand Prix per line: a deployment seeds the snapshot, and starts from this refresh
	writeSnapshot(SNAPSHOT_PATH, builtCircuits, "grandsPrix");

	if (isSnapshot) {
		console.log(`✅ ${builtCircuits.length} circuit(s) written to ${path.relative(process.cwd(), SNAPSHOT_PATH)}`);
		return;
	}

	const { circuits: [circuitsBefore, circuitsAfter], grandsPrix: [grandsPrixBefore, grandsPrixAfter] } = await sendRefresh("/circuits", { circuits: builtCircuits });

	console.log(`✅ ${circuitsAfter} circuit(s), before ${circuitsBefore}; ${grandsPrixAfter} Grand(s) Prix, before ${grandsPrixBefore}; ${latestSeason} calendar`);
}

runRefresh(main);
