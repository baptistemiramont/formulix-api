const { JOLPICA } = require("./constants.js");

let nextRequestAt = 0;
let pauses = 0;
let minDelay = JOLPICA.MIN_DELAY_MS;
let retryAfter = JOLPICA.RETRY_AFTER_S;

/**
 * Keeps the requests to come within Jolpica's hourly limit, for a run of more requests than an hour allows
 */
function keepToHourlyLimit() {
	minDelay = JOLPICA.HOURLY_DELAY_MS;
	retryAfter = JOLPICA.HOURLY_RETRY_AFTER_S;
}

/**
 * Waits for the given duration
 * @param {number} ms - The duration in milliseconds
 * @returns {Promise<void>}
 */
function wait(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Waits for the next free slot within the Jolpica rate limit
 * Requests start one slot apart but run concurrently, so a slow answer does not hold the next ones
 * @returns {Promise<void>}
 */
async function waitForSlot() {
	for (;;) {
		const startAt = Math.max(Date.now(), nextRequestAt);
		const pausesBefore = pauses;

		nextRequestAt = startAt + minDelay;
		await wait(startAt - Date.now());

		// Jolpica throttled another request meanwhile: queue again after the pause
		if (pauses === pausesBefore) return;
	}
}

/**
 * Holds every request, sent or queued, until Jolpica accepts them again
 * @param {Response} response - The 429 response
 */
function pauseRequests(response) {
	pauses++;
	nextRequestAt = Date.now() + Number(response.headers.get("retry-after") || retryAfter) * 1000 + minDelay;
}

/**
 * Requests the Jolpica API within its rate limit
 * @param {string} path - The path after the API root, e.g. "/2026/races/"
 * @param {object} params - The query parameters
 * @returns {Promise<object>} The MRData content of the response
 */
async function request(path, params = {}) {
	const url = `${JOLPICA.API_URL}${path}?${new URLSearchParams({ format: "json", ...params })}`;

	for (let attempt = 1; attempt <= JOLPICA.MAX_ATTEMPTS; attempt++) {
		await waitForSlot();

		const response = await fetch(url);

		if (response.status === 429 && attempt < JOLPICA.MAX_ATTEMPTS) {
			pauseRequests(response);
			await response.body?.cancel();
			continue;
		}

		if (!response.ok) {
			throw new Error(`Jolpica answered ${response.status} to ${path}`);
		}

		const { MRData } = await response.json();

		return MRData;
	}
}

/**
 * Fetches every race result of a driver, page after page
 * @param {string} jolpicaId - The driver's Jolpica id
 * @returns {Promise<object[]>} The driver's races, each with the driver's result only
 */
async function fetchDriverRaces(jolpicaId) {
	const races = [];

	for (let offset = 0; ; offset += JOLPICA.PAGE_SIZE) {
		const { total, RaceTable } = await request(`/drivers/${jolpicaId}/results/`, { limit: JOLPICA.PAGE_SIZE, offset });

		races.push(...RaceTable.Races);

		if (offset + JOLPICA.PAGE_SIZE >= Number(total)) return races;
	}
}

/**
 * Counts the races on a season's calendar, raced or not
 * @param {string} season - The season, e.g. "2026"
 * @returns {Promise<number>} The number of races
 */
async function fetchRacesCount(season) {
	const { total } = await request(`/${season}/races/`, { limit: 1 });

	return Number(total);
}

/**
 * Fetches race results matching a filter, page after page
 * A page holds a set number of results, not of races: a race cut between two pages is put back together
 * @param {string} path - The results path, e.g. "/results/1/" for every winner
 * @returns {Promise<object[]>} The races, each with its matching results
 */
async function fetchRaceResults(path) {
	const races = new Map();

	for (let offset = 0; ; offset += JOLPICA.PAGE_SIZE) {
		const { total, RaceTable } = await request(path, { limit: JOLPICA.PAGE_SIZE, offset });

		for (const race of RaceTable.Races) {
			const key = `${race.season}-${race.round}`;

			if (races.has(key)) races.get(key).Results.push(...race.Results);
			else races.set(key, race);
		}

		if (offset + JOLPICA.PAGE_SIZE >= Number(total)) return [...races.values()];
	}
}

/**
 * Requests constructors' standings, as they stand after one round
 * @param {string} path - The standings path, e.g. "/2026/constructorstandings/"
 * @returns {Promise<object|null>} The standings with their season and round, or null when there are none
 */
async function requestConstructorStandings(path) {
	const { total, StandingsTable } = await request(path, { limit: JOLPICA.PAGE_SIZE });
	const [standings] = StandingsTable.StandingsLists;

	// A season never had that many constructors: a cut list would rank some teams out of it
	if (Number(total) > JOLPICA.PAGE_SIZE) {
		throw new Error(`Jolpica answered ${total} constructors' standings to ${path}`);
	}

	return standings ?? null;
}

/**
 * Requests drivers' standings, as they stand after one round, page after page
 * The Indianapolis 500 brought more than a page of drivers to some seasons of the 1950s
 * @param {string} path - The standings path, e.g. "/2026/driverstandings/"
 * @returns {Promise<object|null>} The standings with their season and round, or null when there are none
 */
async function requestDriverStandings(path) {
	let standings = null;

	for (let offset = 0; ; offset += JOLPICA.PAGE_SIZE) {
		const { total, StandingsTable } = await request(path, { limit: JOLPICA.PAGE_SIZE, offset });
		const [page] = StandingsTable.StandingsLists;

		if (!page) return standings;

		if (standings) standings.DriverStandings.push(...page.DriverStandings);
		else standings = page;

		if (offset + JOLPICA.PAGE_SIZE >= Number(total)) return standings;
	}
}

/**
 * Fetches the constructors' standings of a season, as they stand after its latest round
 * @param {string} season - The season, e.g. "2026"
 * @returns {Promise<object|null>} The standings with the round they stand after, or null for a season without any
 */
function fetchConstructorStandings(season) {
	return requestConstructorStandings(`/${season}/constructorstandings/`);
}

/**
 * Fetches the constructors' standings of a season as they stood after one of its rounds
 * @param {string|number} season - The season, e.g. "2026"
 * @param {string|number} round - The round, e.g. 5
 * @returns {Promise<object|null>} The standings with their season and round, or null for a round not raced
 */
function fetchConstructorStandingsAfterRound(season, round) {
	return requestConstructorStandings(`/${season}/${round}/constructorstandings/`);
}

/**
 * Fetches the drivers' standings of a season, as they stand after its latest round
 * @param {string} season - The season, e.g. "2026"
 * @returns {Promise<object|null>} The standings with the round they stand after, or null for a season without any
 */
function fetchDriverStandings(season) {
	return requestDriverStandings(`/${season}/driverstandings/`);
}

/**
 * Fetches the drivers' standings of a season as they stood after one of its rounds
 * @param {string|number} season - The season, e.g. "2026"
 * @param {string|number} round - The round, e.g. 5
 * @returns {Promise<object|null>} The standings with their season and round, or null for a round not raced
 */
function fetchDriverStandingsAfterRound(season, round) {
	return requestDriverStandings(`/${season}/${round}/driverstandings/`);
}

/**
 * Fetches the circuits of every season, or of the given one
 * @param {string} [season] - The season, e.g. "2026"
 * @returns {Promise<object[]>} The circuits
 */
async function fetchCircuits(season) {
	const path = season ? `/${season}/circuits/` : "/circuits/";
	const circuits = [];

	for (let offset = 0; ; offset += JOLPICA.PAGE_SIZE) {
		const { total, CircuitTable } = await request(path, { limit: JOLPICA.PAGE_SIZE, offset });

		circuits.push(...CircuitTable.Circuits);

		if (offset + JOLPICA.PAGE_SIZE >= Number(total)) return circuits;
	}
}

/**
 * Fetches the latest season Jolpica knows, whether it has started or not
 * @returns {Promise<string>} The season, e.g. "2026"
 */
async function fetchLatestSeason() {
	const { total } = await request("/seasons/", { limit: 1 });
	const { SeasonTable } = await request("/seasons/", { limit: 1, offset: Number(total) - 1 });

	return SeasonTable.Seasons[0].season;
}

/**
 * Fetches a season's calendar, raced or not
 * @param {string|number} season - The season, e.g. "2026"
 * @returns {Promise<object[]>} The races, each with its date and, once Jolpica knows it, its start time
 */
async function fetchRaces(season) {
	const { RaceTable } = await request(`/${season}/races/`, { limit: JOLPICA.PAGE_SIZE });

	return RaceTable.Races;
}

module.exports = {
	keepToHourlyLimit,
	fetchDriverRaces,
	fetchRacesCount,
	fetchConstructorStandings,
	fetchConstructorStandingsAfterRound,
	fetchDriverStandings,
	fetchDriverStandingsAfterRound,
	fetchRaceResults,
	fetchCircuits,
	fetchLatestSeason,
	fetchRaces
};
