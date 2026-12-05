const { formatDriverAvatar } = require("./functions.js");
const { findAvatarCredit } = require("./portraits.js");

/**
 * Lists the names a team raced under, the current one included
 * The current name starts the year after the last former one and shares the team's slug, as the team details seeder sets it
 * @param {object[]} teams - The teams, as data/teams.json holds them
 * @returns {{ teamSlug: string, name: string, slug: string, jolpicaIds: string[], yearOfStart: number, yearOfEnd: number|null }[]} The names, with their seasons
 */
function listTeamNames(teams) {
	return teams.flatMap(({ slug, name, jolpicaIds, yearOfStart, yearOfEnd, formerNames }) => [
		...formerNames.map((formerName) => ({ ...formerName, teamSlug: slug })),
		{
			teamSlug: slug,
			name,
			slug,
			jolpicaIds,
			yearOfStart: formerNames.length ? formerNames.at(-1).yearOfEnd + 1 : yearOfStart,
			yearOfEnd
		}
	]);
}

/**
 * Tells whether a team raced under a name in a season
 * @param {{ yearOfStart: number, yearOfEnd: number|null }} teamName - The name, with its seasons
 * @param {number} season - The season
 * @returns {boolean} Whether the season falls within the name's seasons
 */
function spansSeason({ yearOfStart, yearOfEnd }, season) {
	return yearOfStart <= season && (yearOfEnd === null || season <= yearOfEnd);
}

/**
 * Finds the name a team raced under as a Jolpica constructor in a season
 * A constructor can gather unrelated teams (Renault in 1977 and in 2002): the season tells them apart
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @param {object} constructor - The constructor, as Jolpica returns it
 * @param {number} season - The season
 * @returns {object|null} The name, as listTeamNames returns it, or null when Formulix does not follow the constructor
 */
function findTeamName(teamNames, constructor, season) {
	return teamNames.find((teamName) => teamName.jolpicaIds.includes(constructor.constructorId) && spansSeason(teamName, season)) ?? null;
}

/**
 * Finds the name a team raced under in a season, among its names as the database holds them
 * @param {{ name: string, slug: string, logo: string, yearOfStart: number, yearOfEnd: number|null }[]} teamDetails - The team's names
 * @param {number} season - The season
 * @returns {object|undefined} The name, or undefined when none of them spans the season
 */
function findSeasonName(teamDetails, season) {
	return teamDetails.find((teamDetail) => spansSeason(teamDetail, season));
}

/**
 * Finds a team's colour in a season: Formulix only knows the one of its current name, which shares the team's slug
 * @param {{ slug: string, color: string, TeamDetails: object[] }} team - The team, with its names
 * @param {number} season - The season
 * @returns {string|null} The colour, or null when the team raced under a former name
 */
function findSeasonColor(team, season) {
	const teamDetail = findSeasonName(team.TeamDetails, season);

	return !teamDetail || teamDetail.slug === team.slug ? team.color : null;
}

/**
 * Finds the team that raced under a Jolpica constructor in a season
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @param {object} constructor - The constructor, as Jolpica returns it
 * @param {number} season - The season
 * @returns {{ name: string, slug: string|null }} The team, without slug when Formulix does not follow it
 */
function findConstructorTeam(teamNames, constructor, season) {
	const teamName = findTeamName(teamNames, constructor, season);

	return teamName ? { name: teamName.name, slug: teamName.teamSlug } : { name: constructor.name, slug: null };
}

/**
 * Orders a team's drivers, the latest to race for it first
 * @param {{ lastName: string, firstSeason: number|null, lastSeason: number|null }} driver - The driver, with their seasons for the team
 * @param {{ lastName: string, firstSeason: number|null, lastSeason: number|null }} other - The other driver
 * @returns {number} Negative when the driver comes first, positive when the other one does
 */
function compareTeamDrivers(driver, other) {
	return (other.lastSeason ?? 0) - (driver.lastSeason ?? 0) ||
		(other.firstSeason ?? 0) - (driver.firstSeason ?? 0) ||
		driver.lastName.localeCompare(other.lastName);
}

/**
 * Lists the drivers of a team's page: each once, whichever of its names they raced under, the latest to race for it first
 * @param {object[]} teamDetails - The team's names, each with its drivers and their Current team
 * @param {string[]} currentDriverSlugs - The slugs of the drivers whose Current team it is
 * @param {Map<number, { firstSeason: number, lastSeason: number }>} teamSeasons - Each driver's seasons with the team, by driver id
 * @returns {object[]} The drivers, as the team's page shows them
 */
function listTeamDrivers(teamDetails, currentDriverSlugs, teamSeasons) {
	const drivers = new Map(teamDetails.flatMap(({ Drivers }) => Drivers.map((driver) => [driver.slug, driver])));

	return Array.from(drivers.values(), ({ id, firstName, lastName, slug, avatar, Team: currentTeam }) => ({
		id,
		isCurrentDriver: currentDriverSlugs.includes(slug),
		firstName,
		lastName,
		slug,
		avatar: formatDriverAvatar(avatar),
		avatarCredit: findAvatarCredit(avatar),
		// Their Current team, wherever it is: a former driver with one still races in Formula 1
		currentTeam: currentTeam && { name: currentTeam.name, slug: currentTeam.slug, color: currentTeam.color },
		firstSeason: teamSeasons.get(id)?.firstSeason ?? null,
		lastSeason: teamSeasons.get(id)?.lastSeason ?? null
	})).sort(compareTeamDrivers);
}

module.exports = {
	listTeamNames,
	findTeamName,
	findConstructorTeam,
	findSeasonName,
	findSeasonColor,
	compareTeamDrivers,
	listTeamDrivers
};
