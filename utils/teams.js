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
 * Finds the name a team raced under as a Jolpica constructor in a season
 * A constructor can gather unrelated teams (Renault in 1977 and in 2002): the season tells them apart
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @param {object} constructor - The constructor, as Jolpica returns it
 * @param {number} season - The season
 * @returns {object|null} The name, as listTeamNames returns it, or null when Formulix does not follow the constructor
 */
function findTeamName(teamNames, constructor, season) {
	return teamNames.find(({ jolpicaIds, yearOfStart, yearOfEnd }) => {
		return jolpicaIds.includes(constructor.constructorId) && yearOfStart <= season && (yearOfEnd === null || season <= yearOfEnd);
	}) ?? null;
}

/**
 * Finds the team that raced under a Jolpica constructor in a season
 * @param {object[]} teamNames - The names teams raced under, from listTeamNames
 * @param {object} constructor - The constructor, as Jolpica returns it
 * @param {number} season - The season
 * @returns {{ name: string, slug: string|null }} The team, without slug when Formulix does not follow it
 */
function findTeam(teamNames, constructor, season) {
	const teamName = findTeamName(teamNames, constructor, season);

	return teamName ? { name: teamName.name, slug: teamName.teamSlug } : { name: constructor.name, slug: null };
}

module.exports = {
	listTeamNames,
	findTeamName,
	findTeam
};
