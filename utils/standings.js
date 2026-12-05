const { listTeamNames, findConstructorTeam } = require("./teams.js");

// The constructors' championship started in 1958: earlier seasons have no standings
const FIRST_SEASON = 1958;

// Excluded from the championship, as McLaren was in 2007, or disqualified from it
const EXCLUDED_POSITIONS = ["E", "D"];

/**
 * Reads a position as Jolpica writes it
 * @param {string} positionText - The position, "-" when unclassified, "E" when excluded or "D" when disqualified
 * @returns {number|null} The position, or null when unclassified
 */
function toPosition(positionText) {
	return /^\d+$/.test(positionText) ? Number(positionText) : null;
}

/**
 * Turns a Jolpica constructor or driver standing into a standing of its season
 * @param {object} standing - The standing, as Jolpica returns it
 * @param {number} season - The season
 * @param {boolean} isFinal - Whether the season is over
 * @param {boolean} [isLeadSafe] - Whether the season, still running, has a leader no one can catch any more
 * @returns {{ season: number, position: number|null, points: number, wins: number, isExcluded: boolean, isFinal: boolean, isClinched: boolean }} The standing, without position when unclassified, clinched for that leader only
 */
function toStanding({ positionText, points, wins }, season, isFinal, isLeadSafe = false) {
	const position = toPosition(positionText);

	return {
		season,
		position,
		points: Number(points),
		wins: Number(wins),
		isExcluded: EXCLUDED_POSITIONS.includes(positionText),
		isFinal,
		isClinched: isLeadSafe && position === 1
	};
}

/**
 * Tells whether a season's leader can no longer be caught: their lead over the second is greater than the Points at stake
 * A lead equal to them wins nothing yet: a tie at the end goes to the most wins, which the points cannot tell
 * @param {{ positionText: string, points: string }[]} standings - The season's standings, as Jolpica returns them
 * @param {number} pointsAtStake - The Points at stake
 * @returns {boolean} Whether the leader holds the title
 */
function isLeadSafe(standings, pointsAtStake) {
	const leader = standings.find(({ positionText }) => positionText === "1");
	const second = standings.find(({ positionText }) => positionText === "2");

	return Boolean(leader) && Number(leader.points) - Number(second?.points ?? 0) > pointsAtStake;
}

/**
 * Counts the Points at stake in a season still running, under today's points system
 * @param {{ round: string, Sprint?: object }[]} races - The season's races, raced or not, as Jolpica returns them
 * @param {number} lastRound - The last round raced
 * @param {{ GRAND_PRIX: number, SPRINT: number }} points - The most points a driver or a team scores in a Grand Prix and in a sprint
 * @returns {number} The points still to score, 0 once the last round is raced
 */
function countPointsAtStake(races, lastRound, points) {
	return races
		.filter(({ round }) => Number(round) > lastRound)
		.reduce((total, { Sprint }) => total + points.GRAND_PRIX + (Sprint ? points.SPRINT : 0), 0);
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
 * Orders two standings of a season as the championship ranks them, the unclassified ones last, the most points first
 * @param {object} standing - The standing
 * @param {object} other - The other standing
 * @returns {number} Negative when the standing comes first, positive when the other one does, 0 when they tie
 */
function compareStandings(standing, other) {
	if (ranksAbove(standing, other)) return -1;
	if (ranksAbove(other, standing)) return 1;

	return other.points - standing.points;
}

/**
 * Builds each team's constructors' standings, season by season, from Jolpica data
 * A team entering several constructors in a season (McLaren-Ford and McLaren-BRM in 1968) keeps the best ranked one
 * @param {object} sources - The data to build from
 * @param {object[]} sources.standingsLists - The standings of each season, as Jolpica returns them
 * @param {object[]} sources.teams - The teams, as data/teams.json holds them
 * @param {number|null} sources.runningSeason - The season still running, whose standings are not final yet
 * @param {number} [sources.pointsAtStake] - The running season's Points at stake, none known without them
 * @returns {{ slug: string, standings: object[] }[]} Every team, with its standings in season order
 */
function buildConstructorsStandings({ standingsLists, teams, runningSeason, pointsAtStake = Infinity }) {
	const teamNames = listTeamNames(teams);
	const standingsByTeam = new Map(teams.map(({ slug }) => [slug, new Map()]));

	for (const { season, ConstructorStandings } of standingsLists) {
		const seasonNumber = Number(season);
		const isRunning = seasonNumber === runningSeason;
		const isClinched = isRunning && isLeadSafe(ConstructorStandings, pointsAtStake);

		for (const constructorStanding of ConstructorStandings) {
			const { slug } = findConstructorTeam(teamNames, constructorStanding.Constructor, seasonNumber);

			if (!slug) continue;

			const standing = toStanding(constructorStanding, seasonNumber, !isRunning, isClinched);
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
 * Builds each driver's drivers' standings, season by season, from Jolpica data
 * A season goes with the team the driver ended it with, the teams listed in the order the driver raced for them
 * @param {object} sources - The data to build from
 * @param {object[]} sources.standingsLists - The standings of each season, as Jolpica returns them
 * @param {object[]} sources.drivers - The drivers, as data/drivers.json holds them, each with a jolpicaId
 * @param {object[]} sources.teams - The teams, as data/teams.json holds them
 * @param {number|null} sources.runningSeason - The season still running, whose standings are not final yet
 * @param {number} [sources.pointsAtStake] - The running season's Points at stake, none known without them
 * @returns {{ slug: string, standings: object[] }[]} Every driver, with their standings in season order
 */
function buildDriverStandings({ standingsLists, drivers, teams, runningSeason, pointsAtStake = Infinity }) {
	const teamNames = listTeamNames(teams);

	return drivers.map(({ slug, jolpicaId }) => ({
		slug,
		standings: standingsLists.flatMap(({ season, DriverStandings }) => {
			const driverStanding = DriverStandings.find(({ Driver }) => Driver.driverId === jolpicaId);
			const seasonNumber = Number(season);
			const isRunning = seasonNumber === runningSeason;

			if (!driverStanding) return [];

			return [{
				...toStanding(driverStanding, seasonNumber, !isRunning, isRunning && isLeadSafe(DriverStandings, pointsAtStake)),
				teams: driverStanding.Constructors.map((constructor) => findConstructorTeam(teamNames, constructor, seasonNumber))
			}];
		}).sort((a, b) => a.season - b.season)
	}));
}

/**
 * Turns a Jolpica driver or constructor standing after a round into a Standing after a round
 * @param {{ positionText: string, points: string }} standing - The standing, as Jolpica returns it
 * @param {number} season - The season
 * @param {number} round - The round
 * @returns {{ season: number, round: number, position: number|null, points: number }} The standing, without position when unclassified
 */
function toRoundStanding({ positionText, points }, season, round) {
	return { season, round, position: toPosition(positionText), points: Number(points) };
}

/**
 * Orders Standings after a round by season, then by round
 * @param {{ season: number, round: number }} standing - The standing
 * @param {{ season: number, round: number }} other - The other standing
 * @returns {number} Negative when the standing comes first
 */
function compareRounds(standing, other) {
	return standing.season - other.season || standing.round - other.round;
}

/**
 * Builds each team's Standings after a round from Jolpica data
 * A team entering several constructors in a season keeps the best ranked one, as its season's standing does
 * @param {object} sources - The data to build from
 * @param {object[]} sources.standingsLists - The constructors' standings after each round, as Jolpica returns them
 * @param {object[]} sources.teams - The teams, as data/teams.json holds them
 * @returns {{ slug: string, standings: object[] }[]} Every team, with its standings in round order
 */
function buildTeamRoundStandings({ standingsLists, teams }) {
	const teamNames = listTeamNames(teams);
	const standingsByTeam = new Map(teams.map(({ slug }) => [slug, new Map()]));

	for (const { season, round, ConstructorStandings } of standingsLists) {
		const seasonNumber = Number(season);

		for (const constructorStanding of ConstructorStandings) {
			const { slug } = findConstructorTeam(teamNames, constructorStanding.Constructor, seasonNumber);

			if (!slug) continue;

			const standing = toRoundStanding(constructorStanding, seasonNumber, Number(round));
			const teamStandings = standingsByTeam.get(slug);
			const key = `${season}-${round}`;
			const current = teamStandings.get(key);

			if (!current || ranksAbove(standing, current)) teamStandings.set(key, standing);
		}
	}

	return teams.map(({ slug }) => ({
		slug,
		standings: [...standingsByTeam.get(slug).values()].sort(compareRounds)
	}));
}

/**
 * Builds each driver's Standings after a round from Jolpica data
 * @param {object} sources - The data to build from
 * @param {object[]} sources.standingsLists - The drivers' standings after each round, as Jolpica returns them
 * @param {{ jolpicaId: string, slug: string }[]} sources.drivers - The drivers, each with a jolpicaId: a driver missing from them is left out
 * @returns {{ slug: string, standings: object[] }[]} Every driver with a Standing after a round, in the order of their first one
 */
function buildDriverRoundStandings({ standingsLists, drivers }) {
	const slugs = new Map(drivers.filter(({ jolpicaId }) => jolpicaId).map(({ jolpicaId, slug }) => [jolpicaId, slug]));
	const standingsByDriver = new Map();

	for (const { season, round, DriverStandings } of [...standingsLists].sort(compareRounds)) {
		for (const driverStanding of DriverStandings) {
			const slug = slugs.get(driverStanding.Driver.driverId);

			if (!slug) continue;

			if (!standingsByDriver.has(slug)) standingsByDriver.set(slug, []);

			standingsByDriver.get(slug).push(toRoundStanding(driverStanding, Number(season), Number(round)));
		}
	}

	return [...standingsByDriver].map(([slug, standings]) => ({ slug, standings: standings.sort(compareRounds) }));
}

/**
 * Lines up a driver's or team's Standings after a round with the Rounds of their season
 * @param {number[]} rounds - The season's rounds, in order
 * @param {{ round: number, position: number|null, points: number }[]} standings - The driver's or team's Standings after a round in the season
 * @returns {({ position: number|null, points: number }|null)[]} The standing after each round, null where they have none, before the first round they raced
 */
function alignRoundStandings(rounds, standings) {
	const standingsByRound = new Map(standings.map(({ round, position, points }) => [round, { position, points }]));

	return rounds.map((round) => standingsByRound.get(round) ?? null);
}

/**
 * Finds the last round Standings after a round are held for
 * @param {{ standings: { season: number, round: number }[] }[]} items - The drivers or teams, each with their Standings after a round
 * @returns {{ season: number, round: number }|null} The season and round, or null without any standing
 */
function findLastRound(items) {
	return items.flatMap(({ standings }) => standings).reduce((last, standing) => {
		return !last || compareRounds(standing, last) > 0 ? { season: standing.season, round: standing.round } : last;
	}, null);
}

/**
 * Merges refreshed Standings after a round into their snapshot, the refresh replacing every round from its first one on
 * @param {{ slug: string, standings: object[] }[]} snapshot - The drivers or teams, as their snapshot holds them
 * @param {{ slug: string, standings: object[] }[]} refreshed - The drivers or teams, with their Standings after the refreshed rounds
 * @param {{ season: number, round: number }} from - The first refreshed round
 * @returns {{ slug: string, standings: object[] }[]} The snapshot's drivers or teams then the new ones, each with their standings in round order, those left without any out
 */
function mergeRoundStandings(snapshot, refreshed, from) {
	const merged = new Map(snapshot.map(({ slug, standings }) => [slug, standings.filter((standing) => compareRounds(standing, from) < 0)]));

	for (const { slug, standings } of refreshed) {
		merged.set(slug, [...(merged.get(slug) ?? []), ...standings]);
	}

	return [...merged]
		.filter(([, standings]) => standings.length)
		.map(([slug, standings]) => ({ slug, standings: standings.sort(compareRounds) }));
}

/**
 * Checks a driver's or a team's Standings after a round as sent for a refresh
 * @param {object} item - The driver's or team's slug, with their standings
 * @returns {boolean} Whether the slug is set and every standing is well formed, one per round
 */
function isValidRoundStandings(item) {
	return typeof item?.slug === "string" && item.slug !== "" &&
		Array.isArray(item.standings) &&
		item.standings.every((standing) => {
			return Number.isInteger(standing?.season) &&
				Number.isInteger(standing.round) && standing.round > 0 &&
				(standing.position === null || (Number.isInteger(standing.position) && standing.position > 0)) &&
				Number.isFinite(standing.points) && standing.points >= 0;
		}) &&
		new Set(item.standings.map(({ season, round }) => `${season}-${round}`)).size === item.standings.length;
}

/**
 * Tells whether a standing is a title, a constructors' or a world one: first once its season is over, or once no one can catch it
 * @param {{ position: number|null, isFinal: boolean, isClinched: boolean }} standing - The standing
 * @returns {boolean} Whether the championship is won that season
 */
function isTitle({ position, isFinal, isClinched }) {
	return position === 1 && (isFinal || isClinched === true);
}

/**
 * Counts the titles among standings: a team's constructors' titles, whichever of its names it raced under, or a driver's world titles
 * @param {object[]} standings - The team's or the driver's standings
 * @returns {number} The number of titles
 */
function countTitles(standings) {
	return standings.filter(isTitle).length;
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
		typeof standing.isFinal === "boolean" &&
		typeof standing.isClinched === "boolean";
}

/**
 * Checks a team a driver raced for in a season, as sent for a drivers' standings refresh
 * @param {object} team - The team
 * @returns {boolean} Whether the name is set and the slug is a string, or null when Formulix does not follow the team
 */
function isValidStandingTeam(team) {
	return typeof team?.name === "string" && team.name !== "" &&
		(team.slug === null || (typeof team.slug === "string" && team.slug !== ""));
}

/**
 * Checks a driver's standings as sent for a drivers' standings refresh
 * @param {object} driver - The driver's slug, with their standings
 * @returns {boolean} Whether the slug is set and every standing is well formed with its teams, one per season
 */
function isValidDriverStandings(driver) {
	return typeof driver?.slug === "string" && driver.slug !== "" &&
		Array.isArray(driver.standings) &&
		driver.standings.every((standing) => {
			return isValidStanding(standing) &&
				Array.isArray(standing.teams) && standing.teams.length > 0 && standing.teams.every(isValidStandingTeam);
		}) &&
		new Set(driver.standings.map(({ season }) => season)).size === driver.standings.length;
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

/**
 * Finds each driver's first and last season with a team, from their drivers' standings
 * A season counts whenever the driver raced for the team in it, whether they ended it there or not
 * @param {{ driverId: number, season: number, teams: { slug: string|null }[] }[]} driverStandings - The drivers' standings, each with the teams of its season
 * @param {string} teamSlug - The team's slug
 * @returns {Map<number, { firstSeason: number, lastSeason: number }>} The seasons of each driver who raced for the team, by driver id
 */
function findTeamSeasons(driverStandings, teamSlug) {
	const teamSeasons = new Map();

	for (const { driverId, season, teams } of driverStandings) {
		if (!teams.some(({ slug }) => slug === teamSlug)) continue;

		const seasons = teamSeasons.get(driverId);

		teamSeasons.set(driverId, {
			firstSeason: Math.min(seasons?.firstSeason ?? season, season),
			lastSeason: Math.max(seasons?.lastSeason ?? season, season)
		});
	}

	return teamSeasons;
}

module.exports = {
	FIRST_SEASON,
	buildConstructorsStandings,
	buildDriverStandings,
	countPointsAtStake,
	buildTeamRoundStandings,
	buildDriverRoundStandings,
	findLastRound,
	mergeRoundStandings,
	alignRoundStandings,
	compareStandings,
	findTeamSeasons,
	isTitle,
	countTitles,
	isValidTeamStandings,
	isValidDriverStandings,
	isValidRoundStandings
};
