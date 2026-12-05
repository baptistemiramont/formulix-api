const { REFRESHED_FIELDS } = require("./drivers.js");
const { isSameValue } = require("./figures.js");
const { countTitles } = require("./standings.js");

/**
 * Plans a drivers' refresh against the drivers the API holds: who to create, who to update and how, the Team names each one raced under
 * @param {object[]} drivers - The drivers the refresh sends, each with the image of the Portrait the API names for them
 * @param {object[]} knownDrivers - The drivers the API holds, each with their Current team's slug
 * @param {Map<string, number>} teamIds - The ids of the teams the API holds, by slug
 * @param {Map<string, number>} teamNameIds - The ids of the Team names the API holds, by slug
 * @returns {{ created: object[], updated: object[], unchanged: string[], teamNameLinks: { slug: string, teamNameId: number }[], unknownTeams: string[] }} The drivers to create and to update, each with their fields, the ones left as they are, each driver's Team names and the teams the API does not hold
 */
function planDriversRefresh(drivers, knownDrivers, teamIds, teamNameIds) {
	const knownBySlug = new Map(knownDrivers.map((driver) => [driver.slug, driver]));
	const unknownTeams = new Set();
	const created = [];
	const updated = [];
	const unchanged = [];

	for (const driver of drivers) {
		if (driver.currentTeam && !teamIds.has(driver.currentTeam)) unknownTeams.add(driver.currentTeam);

		const fields = {
			...Object.fromEntries(REFRESHED_FIELDS.map((field) => [field, driver[field]])),
			portrait: driver.portrait,
			currentTeamId: teamIds.get(driver.currentTeam) ?? null
		};
		const knownDriver = knownBySlug.get(driver.slug);

		if (!knownDriver) {
			created.push({ slug: driver.slug, fields });
			continue;
		}

		const currentTeam = teamIds.has(driver.currentTeam) ? driver.currentTeam : null;
		const changes = [...REFRESHED_FIELDS, "portrait"].filter((field) => !isSameValue(knownDriver[field], fields[field])).map((field) => [field, [knownDriver[field], fields[field]]]);

		if (knownDriver.currentTeam !== currentTeam) changes.push(["currentTeam", [knownDriver.currentTeam, currentTeam]]);

		if (changes.length) {
			updated.push({ slug: driver.slug, fields, changes: Object.fromEntries(changes) });
		} else {
			unchanged.push(driver.slug);
		}
	}

	const teamNameLinks = drivers.flatMap(({ slug, teamNames }) => teamNames.flatMap((teamNameSlug) => {
		if (!teamNameIds.has(teamNameSlug)) {
			unknownTeams.add(teamNameSlug);
			return [];
		}

		return [{ slug, teamNameId: teamNameIds.get(teamNameSlug) }];
	}));

	return { created, updated, unchanged, teamNameLinks, unknownTeams: [...unknownTeams] };
}

/**
 * Turns what a refresh sends for each driver or team into rows, for the ones the API holds
 * @param {{ slug: string }[]} items - The drivers or teams the refresh sends
 * @param {Map<string, number>} ids - The ids of the drivers or teams the API holds, by slug
 * @param {(item: object, id: number) => object[]} toRows - The rows of a driver or team the API holds
 * @returns {{ rows: object[], unknown: string[] }} The rows, and the drivers or teams the API does not hold
 */
function toKnownRows(items, ids, toRows) {
	return {
		rows: items.filter(({ slug }) => ids.has(slug)).flatMap((item) => toRows(item, ids.get(item.slug))),
		unknown: items.filter(({ slug }) => !ids.has(slug)).map(({ slug }) => slug)
	};
}

/**
 * Turns the standings a refresh sends into rows: Drivers' standings, Constructors' standings or Standings after a round
 * @param {{ slug: string, standings: object[] }[]} items - The drivers or teams, each with their standings
 * @param {Map<string, number>} ids - The ids of the drivers or teams the API holds, by slug
 * @param {string} key - The column naming the driver or the team: driverId or teamId
 * @returns {{ rows: object[], unknown: string[] }} The rows, and the drivers or teams the API does not hold
 */
function toStandingRows(items, ids, key) {
	return toKnownRows(items, ids, ({ standings }, id) => standings.map((standing) => ({ ...standing, [key]: id })));
}

/**
 * Turns the Race results a refresh sends into rows, the team of the car by its name and slug
 * @param {{ slug: string, results: object[] }[]} drivers - The drivers, each with their Race results
 * @param {Map<string, number>} ids - The ids of the drivers the API holds, by slug
 * @returns {{ rows: object[], unknown: string[] }} The rows, and the drivers the API does not hold
 */
function toRaceResultRows(drivers, ids) {
	return toKnownRows(drivers, ids, ({ results }, driverId) => results.map(({ season, round, result, points, grid, team }) => ({
		driverId,
		season,
		round,
		result,
		points,
		grid,
		teamName: team.name,
		teamSlug: team.slug
	})));
}

/**
 * Lists the rounds Standings after a round are sent for: the ones a refresh replaces, the others kept
 * @param {{ standings: { season: number, round: number }[] }[]} items - The drivers or teams, with their Standings after a round
 * @returns {{ season: number, round: number }[]} Each round once
 */
function listSentRounds(items) {
	const rounds = new Map(items.flatMap(({ standings }) => standings.map(({ season, round }) => [`${season}-${round}`, { season, round }])));

	return [...rounds.values()];
}

/**
 * Plans a Constructors' standings refresh: the rows of the teams the API holds, and their Constructors' titles counted again
 * @param {{ slug: string, standings: object[] }[]} teams - The teams the refresh sends, each with their standings
 * @param {{ id: number, slug: string, constructorsTitles: number }[]} knownTeams - The teams the API holds, among the ones sent
 * @returns {{ rows: object[], unknown: string[], titles: { slug: string, constructorsTitles: number[] }[] }} The rows, the teams the API does not hold, and the titles that changed, before and after
 */
function planConstructorsStandingsRefresh(teams, knownTeams) {
	const knownBySlug = new Map(knownTeams.map((team) => [team.slug, team]));
	const { rows, unknown } = toStandingRows(teams, new Map(knownTeams.map(({ id, slug }) => [slug, id])), "teamId");
	const titles = teams.filter(({ slug }) => knownBySlug.has(slug)).flatMap(({ slug, standings }) => {
		const before = knownBySlug.get(slug).constructorsTitles;
		const after = countTitles(standings);

		return before === after ? [] : [{ slug, constructorsTitles: [before, after] }];
	});

	return { rows, unknown, titles };
}

module.exports = {
	planDriversRefresh,
	toStandingRows,
	toRaceResultRows,
	listSentRounds,
	planConstructorsStandingsRefresh
};
