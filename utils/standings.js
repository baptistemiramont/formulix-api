const { listTeamNames, findTeam } = require("./teams.js");

// The constructors' championship started in 1958: earlier seasons have no standings
const FIRST_SEASON = 1958;

// Excluded from the championship, as McLaren was in 2007, or disqualified from it
const EXCLUDED_POSITIONS = ["E", "D"];

/**
 * Turns a Jolpica constructor standing into a team's standing
 * @param {object} standing - The constructor standing, as Jolpica returns it
 * @param {number} season - The season
 * @param {boolean} isFinal - Whether the season is over
 * @returns {{ season: number, position: number|null, points: number, wins: number, isExcluded: boolean, isFinal: boolean }} The standing, without position when unclassified
 */
function toStanding({ positionText, points, wins }, season, isFinal) {
	return {
		season,
		position: /^\d+$/.test(positionText) ? Number(positionText) : null,
		points: Number(points),
		wins: Number(wins),
		isExcluded: EXCLUDED_POSITIONS.includes(positionText),
		isFinal
	};
}

/**
 * Tells whether a standing ranks above another, an unclassified one ranking below every other
 * @param {object} standing - The standing
 * @param {object} other - The other standing
 * @returns {boolean} Whether the standing ranks above the other one
 */
function ranksAbove(standing, other) {
	return standing.position !== null && (other.position === null || standing.position < other.position);
}

/**
 * Builds each team's constructors' standings, season by season, from Jolpica data
 * A team entering several constructors in a season (McLaren-Ford and McLaren-BRM in 1968) keeps the best ranked one
 * @param {object} sources - The data to build from
 * @param {object[]} sources.standingsLists - The standings of each season, as Jolpica returns them
 * @param {object[]} sources.teams - The teams, as data/teams.json holds them
 * @param {number|null} sources.runningSeason - The season still running, whose standings are not final yet
 * @returns {{ slug: string, standings: object[] }[]} Every team, with its standings in season order
 */
function buildStandings({ standingsLists, teams, runningSeason }) {
	const teamNames = listTeamNames(teams);
	const standingsByTeam = new Map(teams.map(({ slug }) => [slug, new Map()]));

	for (const { season, ConstructorStandings } of standingsLists) {
		const seasonNumber = Number(season);

		for (const constructorStanding of ConstructorStandings) {
			const { slug } = findTeam(teamNames, constructorStanding.Constructor, seasonNumber);

			if (!slug) continue;

			const standing = toStanding(constructorStanding, seasonNumber, seasonNumber !== runningSeason);
			const teamStandings = standingsByTeam.get(slug);
			const current = teamStandings.get(seasonNumber);

			if (!current || ranksAbove(standing, current)) teamStandings.set(seasonNumber, standing);
		}
	}

	return teams.map(({ slug }) => ({
		slug,
		standings: [...standingsByTeam.get(slug).values()].sort((a, b) => a.season - b.season)
	}));
}

/**
 * Tells whether a standing is a constructors' title: first once its season is over
 * @param {{ position: number|null, isFinal: boolean }} standing - The standing
 * @returns {boolean} Whether the team won the constructors' championship that season
 */
function isConstructorsTitle({ position, isFinal }) {
	return position === 1 && isFinal;
}

/**
 * Counts a team's constructors' titles, whichever of its names it raced under
 * @param {object[]} standings - The team's standings
 * @returns {number} The number of constructors' titles
 */
function countConstructorsTitles(standings) {
	return standings.filter(isConstructorsTitle).length;
}

/**
 * Checks a standing as sent for a standings refresh
 * @param {object} standing - The standing
 * @returns {boolean} Whether the season, position, points, wins and flags are well formed
 */
function isValidStanding(standing) {
	return Number.isInteger(standing?.season) &&
		(standing.position === null || (Number.isInteger(standing.position) && standing.position > 0)) &&
		Number.isFinite(standing.points) && standing.points >= 0 &&
		Number.isInteger(standing.wins) && standing.wins >= 0 &&
		typeof standing.isExcluded === "boolean" &&
		typeof standing.isFinal === "boolean";
}

/**
 * Checks a team's standings as sent for a standings refresh
 * @param {object} team - The team's slug, with its standings
 * @returns {boolean} Whether the slug is set and every standing is well formed, one per season
 */
function isValidTeamStandings(team) {
	return typeof team?.slug === "string" && team.slug !== "" &&
		Array.isArray(team.standings) && team.standings.every(isValidStanding) &&
		new Set(team.standings.map(({ season }) => season)).size === team.standings.length;
}

module.exports = {
	FIRST_SEASON,
	buildStandings,
	isConstructorsTitle,
	countConstructorsTitles,
	isValidTeamStandings
};
