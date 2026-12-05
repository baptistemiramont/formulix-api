const { formatDriverAvatar, formatTeamLogo } = require("./functions.js");
const { findAvatarCredit } = require("./portraits.js");
const { alignRaceResults } = require("./results.js");
const { alignRoundStandings, compareStandings, isTitle } = require("./standings.js");
const { findSeasonColor, findSeasonName } = require("./teams.js");

// A season asked for is a year
const SEASON_PATTERN = /^\d{4}$/;

/**
 * Tells whether a season asked for is a year, or none at all
 * @param {string|number|undefined} askedSeason - The season of the query string, or one the Offline copy asks for
 * @returns {boolean} Whether the season can be looked for
 */
function isValidSeason(askedSeason) {
	return askedSeason === undefined || SEASON_PATTERN.test(askedSeason);
}

/**
 * Finds the season a request asks for among the seasons with standings, the Current season when it asks for none
 * @param {string|number|undefined} askedSeason - The season of the query string, or one the Offline copy asks for
 * @param {number[]} seasons - The seasons with standings, the latest first
 * @returns {number|undefined} The season, or undefined when it has no standings
 */
function findSeason(askedSeason, seasons) {
	const season = askedSeason === undefined ? seasons[0] : Number(askedSeason);

	return seasons.includes(season) ? season : undefined;
}

/**
 * Finds the team a driver ended a season with, the one their Drivers' standing goes with
 * @param {{ teams: { name: string, slug: string|null }[] }} standing - The Drivers' standing, with the teams of its season
 * @returns {{ name: string, slug: string|null }} The team
 */
function findSeasonTeam({ teams }) {
	return teams.at(-1);
}

/**
 * Lines a season's Standings after a round up with its Rounds
 * @param {object[]} roundStandings - The season's Standings after a round
 * @param {{ round: number, name: string }[]} grandsPrix - The season's Grands Prix
 * @param {string} key - The column naming the team or the driver: teamId or driverId
 * @returns {{ rounds: { round: number, name: string|null }[], findAfterRounds: (id: number) => object[] }} The Rounds with the name of their Grand Prix, in order, and what lines up a team's or driver's Standings after a round with them
 */
function lineUpRounds(roundStandings, grandsPrix, key) {
	const names = new Map(grandsPrix.map(({ round, name }) => [round, name]));
	const rounds = [...new Set(roundStandings.map(({ round }) => round))].sort((a, b) => a - b);
	const standingsById = Map.groupBy(roundStandings, (standing) => standing[key]);

	return {
		rounds: rounds.map((round) => ({ round, name: names.get(round) ?? null })),
		findAfterRounds: (id) => alignRoundStandings(rounds, standingsById.get(id) ?? [])
	};
}

/**
 * Builds a season's drivers' championship: every Drivers' standing, with the team the driver ended the season with
 * @param {object} sources - The season's data, as the database holds it
 * @param {number} sources.season - The season
 * @param {number[]} sources.seasons - The seasons with standings, the latest first
 * @param {object[]} sources.standings - The season's Drivers' standings, each with its driver
 * @param {object[]} sources.roundStandings - The season's Standings after a round of the drivers
 * @param {{ round: number, name: string }[]} sources.grandsPrix - The season's Grands Prix
 * @param {object[]} sources.raceResults - The season's Race results
 * @param {object[]} sources.teams - The teams the drivers ended the season with, each with its names
 * @returns {object} The championship
 */
function toDriversChampionship({ season, seasons, standings, roundStandings, grandsPrix, raceResults, teams }) {
	const { rounds, findAfterRounds } = lineUpRounds(roundStandings, grandsPrix, "driverId");
	const raceResultsByDriver = Map.groupBy(raceResults, ({ driverId }) => driverId);
	const teamsBySlug = new Map(teams.map((team) => [team.slug, team]));

	const driverStandings = standings.map((standing) => {
		const { driverId, position, points, wins, isExcluded, isFinal, isClinched, Driver: driver } = standing;
		const { name, slug } = findSeasonTeam(standing);
		const team = teamsBySlug.get(slug);

		return {
			position,
			points,
			wins,
			isExcluded,
			isTitle: isTitle({ position, isFinal, isClinched }),
			driver: {
				firstName: driver.firstName,
				lastName: driver.lastName,
				slug: driver.slug,
				avatar: formatDriverAvatar(driver.avatar),
				avatarCredit: findAvatarCredit(driver.avatar)
			},
			team: {
				name,
				slug,
				color: team ? findSeasonColor(team, season) : null
			},
			afterRounds: findAfterRounds(driverId),
			// At each of the same rounds: null where the driver was not entered
			raceResults: alignRaceResults(rounds.map(({ round }) => round), raceResultsByDriver.get(driverId) ?? [])
		};
	}).sort((a, b) => compareStandings(a, b) || a.driver.lastName.localeCompare(b.driver.lastName));

	return {
		season,
		isFinal: standings.every(({ isFinal }) => isFinal),
		seasons,
		rounds,
		standings: driverStandings
	};
}

/**
 * Builds a season's constructors' championship: every Constructors' standing, under the name the team raced under
 * @param {object} sources - The season's data, as the database holds it
 * @param {number} sources.season - The season
 * @param {number[]} sources.seasons - The seasons with standings, the latest first
 * @param {object[]} sources.standings - The season's Constructors' standings, each with its team and the team's names
 * @param {object[]} sources.roundStandings - The season's Standings after a round of the teams
 * @param {{ round: number, name: string }[]} sources.grandsPrix - The season's Grands Prix
 * @returns {object} The championship
 */
function toConstructorsChampionship({ season, seasons, standings, roundStandings, grandsPrix }) {
	const { rounds, findAfterRounds } = lineUpRounds(roundStandings, grandsPrix, "teamId");

	const teamStandings = standings.map(({ teamId, position, points, wins, isExcluded, isFinal, isClinched, Team: team }) => {
		// The name and logo the team raced under that season
		const seasonName = findSeasonName(team.TeamDetails, season) ?? team;

		return {
			position,
			points,
			wins,
			isExcluded,
			isTitle: isTitle({ position, isFinal, isClinched }),
			team: {
				name: seasonName.name,
				slug: team.slug,
				logo: formatTeamLogo(seasonName.logo),
				color: findSeasonColor(team, season)
			},
			afterRounds: findAfterRounds(teamId)
		};
	}).sort((a, b) => compareStandings(a, b) || a.team.name.localeCompare(b.team.name));

	return {
		season,
		isFinal: standings.every(({ isFinal }) => isFinal),
		seasons,
		rounds,
		standings: teamStandings
	};
}

module.exports = {
	isValidSeason,
	findSeason,
	findSeasonTeam,
	toDriversChampionship,
	toConstructorsChampionship
};
