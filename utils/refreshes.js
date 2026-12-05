const { REFRESHED_FIELDS } = require("./drivers.js");
const { isSameValue } = require("./figures.js");

/**
 * Plans a drivers' refresh against the drivers the API holds: who to create, who to update and how, the team names each one raced under
 * @param {object[]} drivers - The drivers the refresh sends, each with the image the API names for them
 * @param {object[]} knownDrivers - The drivers the API holds, each with their Current team's slug
 * @param {Map<string, number>} teamIds - The ids of the teams the API holds, by slug
 * @param {Map<string, number>} teamDetailIds - The ids of the team names the API holds, by slug
 * @returns {{ created: object[], updated: object[], unchanged: string[], teamLinks: { slug: string, teamDetailId: number }[], unknownTeams: string[] }} The drivers to create and to update, each with their fields, the ones left as they are, each driver's team names and the teams the API does not hold
 */
function planDriversRefresh(drivers, knownDrivers, teamIds, teamDetailIds) {
	const knownBySlug = new Map(knownDrivers.map((driver) => [driver.slug, driver]));
	const unknownTeams = new Set();
	const created = [];
	const updated = [];
	const unchanged = [];

	for (const driver of drivers) {
		if (driver.currentTeam && !teamIds.has(driver.currentTeam)) unknownTeams.add(driver.currentTeam);

		const fields = {
			...Object.fromEntries(REFRESHED_FIELDS.map((field) => [field, driver[field]])),
			avatar: driver.avatar,
			currentTeamId: teamIds.get(driver.currentTeam) ?? null
		};
		const knownDriver = knownBySlug.get(driver.slug);

		if (!knownDriver) {
			created.push({ slug: driver.slug, fields });
			continue;
		}

		const currentTeam = teamIds.has(driver.currentTeam) ? driver.currentTeam : null;
		const changes = [...REFRESHED_FIELDS, "avatar"].filter((field) => !isSameValue(knownDriver[field], fields[field])).map((field) => [field, [knownDriver[field], fields[field]]]);

		if (knownDriver.currentTeam !== currentTeam) changes.push(["currentTeam", [knownDriver.currentTeam, currentTeam]]);

		if (changes.length) {
			updated.push({ slug: driver.slug, fields, changes: Object.fromEntries(changes) });
		} else {
			unchanged.push(driver.slug);
		}
	}

	const teamLinks = drivers.flatMap(({ slug, teams }) => teams.flatMap((teamSlug) => {
		if (!teamDetailIds.has(teamSlug)) {
			unknownTeams.add(teamSlug);
			return [];
		}

		return [{ slug, teamDetailId: teamDetailIds.get(teamSlug) }];
	}));

	return { created, updated, unchanged, teamLinks, unknownTeams: [...unknownTeams] };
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

module.exports = {
	planDriversRefresh,
	toStandingRows
};
