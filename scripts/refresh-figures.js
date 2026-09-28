// Recomputes the drivers' figures from Jolpica race results and sends them to the API
// Usage: API_URL=https://... REFRESH_TOKEN=... node scripts/refresh-figures.js
const drivers = require("../data/drivers.json");
const { fetchDriverRaces, fetchChampions } = require("../utils/jolpica.js");
const { computeDriverFigures } = require("../utils/figures.js");
const { RESOURCES_PATH } = require("../utils/constants.js");

async function main() {
	const { API_URL, REFRESH_TOKEN } = process.env;

	if (!API_URL || !REFRESH_TOKEN) {
		throw new Error("API_URL and REFRESH_TOKEN are required");
	}

	const trackedDrivers = drivers.filter(({ jolpicaId }) => jolpicaId);
	const racesByDriver = new Map(await Promise.all(trackedDrivers.map(async ({ slug, jolpicaId }) => {
		return [slug, await fetchDriverRaces(jolpicaId)];
	})));

	// An empty answer would wipe the figures out: better keep the current ones
	const driversWithRaces = trackedDrivers.filter(({ slug }) => racesByDriver.get(slug).length);
	const seasons = new Set([...racesByDriver.values()].flat().map((race) => race.season));
	const champions = await fetchChampions([...seasons]);

	const figures = driversWithRaces.map(({ slug, jolpicaId }) => ({
		slug,
		...computeDriverFigures(jolpicaId, racesByDriver.get(slug), champions)
	}));

	const response = await fetch(`${API_URL}${RESOURCES_PATH.ENDPOINTS_ROOT}/admin/figures`, {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${REFRESH_TOKEN}`
		},
		body: JSON.stringify({ figures })
	});
	const { message, data } = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(`The API answered ${response.status}: ${message || response.statusText}`);
	}

	for (const { slug, changes } of data.updated) {
		const details = Object.entries(changes).map(([field, [before, after]]) => `${field} ${before} → ${after}`);
		console.log(`✏️  ${slug}: ${details.join(", ")}`);
	}

	const withoutRaces = trackedDrivers.filter((driver) => !driversWithRaces.includes(driver)).map(({ slug }) => slug);

	if (withoutRaces.length) console.log(`⚠️  No race found, figures kept: ${withoutRaces.join(", ")}`);
	if (data.unknown.length) console.log(`⚠️  Unknown to the API: ${data.unknown.join(", ")}`);

	console.log(`✅ ${data.updated.length} driver(s) updated, ${data.unchanged.length} unchanged`);
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
