const { DEFAULT_IMAGES } = require("./constants.js");
const { formatPortrait, formatTeamLogo } = require("./functions.js");
const { LIST_SPECS, listItems } = require("./lists.js");
const { PHOTOS_FOLDER } = require("./portraits.js");

/**
 * Answers, path by path, the requests the app makes to show its pages, as their routes answer them
 * Searches and filters stay out: the app keeps the ones it made online
 * @param {object} sources - What the routes answer from, each as the controllers give it
 * @param {() => Promise<object[]>} sources.listDrivers - Every driver, in the order the app shows them
 * @param {() => Promise<object[]>} sources.listTeams - Every team, in the order the app shows them
 * @param {() => Promise<object[]>} sources.listCircuits - Every circuit, in the order the app shows them
 * @param {(slug: string) => Promise<object>} sources.findDriver - A driver's page
 * @param {(slug: string) => Promise<object>} sources.findTeam - A team's page
 * @param {(slug: string) => Promise<object>} sources.findCircuit - A circuit's page
 * @param {(season?: number) => Promise<object|null>} sources.findDriversChampionship - A season's drivers' championship, the Current season's without one
 * @param {(season?: number) => Promise<object|null>} sources.findConstructorsChampionship - A season's constructors' championship, the Current season's without one
 * @param {() => Promise<object>} sources.findRecords - The totals and the Records
 * @returns {Promise<Object<string, object>>} Each answer's body, by its path under the endpoints root
 */
async function collectAnswers(sources) {
	const answers = {};
	const answer = (path, body) => {
		answers[path] = { message: "ok", ...body };
	};
	const [drivers, teams, circuits] = await Promise.all([sources.listDrivers(), sources.listTeams(), sources.listCircuits()]);

	// Each list as it opens, page by page; the teams whole too, which the app reads their colours from
	for (const [resource, items] of Object.entries({ drivers, teams, circuits })) {
		if (!items.length) continue;

		for (let page = 1, pageCount = 1; page <= pageCount; page++) {
			const list = listItems(items, { page: String(page) }, LIST_SPECS[resource]);

			pageCount = list.meta.pageCount;
			answer(`/${resource}?page=${page}`, list);
		}
	}

	if (teams.length) answer("/teams", listItems(teams, {}, LIST_SPECS.teams));
	// The circuits whole too, which the app places on its map
	if (circuits.length) answer("/circuits", listItems(circuits, {}, LIST_SPECS.circuits));

	// One after the other: the copy is built in the background, the visitors' requests go first
	for (const { slug } of drivers) answer(`/drivers/${slug}`, { data: await sources.findDriver(slug) });
	for (const { slug } of teams) answer(`/teams/${slug}`, { data: await sources.findTeam(slug) });
	for (const { slug } of circuits) answer(`/circuits/${slug}`, { data: await sources.findCircuit(slug) });

	const championships = [
		["/standings/drivers", sources.findDriversChampionship],
		["/standings/teams", sources.findConstructorsChampionship]
	];

	// The Current season as the app first asks for it, then every season by its year, the current one included
	for (const [path, findChampionship] of championships) {
		const current = await findChampionship();

		if (!current) continue;

		answer(path, { data: current });

		for (const season of current.seasons) {
			answer(`${path}?season=${season}`, { data: season === current.season ? current : await findChampionship(season) });
		}
	}

	answer("/records", { data: await sources.findRecords() });

	return answers;
}

/**
 * Lists the images the Offline copy keeps from the start: every logo and every cutout, with the default ones
 * A free photo stays out, kept once its driver's page was seen
 * @param {string[]} portraits - The images of the drivers' Portraits, as the database holds them
 * @param {string[]} logos - The logos of the Teams and of their Team names, as the database holds them
 * @returns {string[]} The images' addresses, each once
 */
function listKeptImages(portraits, logos) {
	const cutouts = portraits.filter((portrait) => !portrait.startsWith(`${PHOTOS_FOLDER}/`));

	return [...new Set([
		...[DEFAULT_IMAGES.drivers, ...cutouts].map(formatPortrait),
		...[DEFAULT_IMAGES.teams, ...logos].map(formatTeamLogo)
	])];
}

module.exports = { collectAnswers, listKeptImages };
