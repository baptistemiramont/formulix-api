const { Driver, DriverStanding, DriverTeamDetail, Standing, TeamDetail, Team, sequelize } = require("../models/index.js");
const { listTeamWinsAndPoles } = require("../utils/circuits.js");
const { LIST_SPECS, listItems, orderTeams } = require("../utils/lists.js");
const { planTeamStandingsRefresh } = require("../utils/refreshes.js");
const { findTeamSeasons, isTitle, isValidTeamStandings } = require("../utils/standings.js");
const { listTeamDrivers } = require("../utils/teams.js");
const { findWonOrPoleGrandsPrix } = require("./circuits.js");

/**
 * Lists every team, in the order the app shows them: the grid first, then the teams that left it, the latest first
 * @returns {Promise<object[]>} The teams
 */
async function listTeams() {
	const teams = await Team.findAll({ order: [["id", "ASC"]] });

	return orderTeams(teams.map((team) => {
		const { id, isActive, name, fullName, slug, worldChampionships, yearOfStart, yearOfEnd, logo, color } = team.toJSON();

		return {
			id,
			isActive,
			name,
			fullName,
			slug,
			worldChampionships,
			yearOfStart,
			yearOfEnd,
			logo,
			color
		};
	}));
}

/**
 * Searches, filters and pages the teams as a request asks
 * @param {object} query - The request query
 * @returns {Promise<object|null>} The page of teams, { error } for a query turned down, or null without any team
 */
async function searchTeams(query) {
	const teams = await listTeams();

	return teams.length ? listItems(teams, query, LIST_SPECS.teams) : null;
}

/**
 * Finds what a team's page shows: its names, its drivers, its Constructors' standings, its Grand Prix wins and Pole positions
 * @param {string} teamSlug - The team's slug
 * @returns {Promise<object|null>} The team, or null when no team has this slug
 */
async function findTeam(teamSlug) {
	const team = await Team.findOne({
		where: { slug: teamSlug },
		include: [
			{
				model: TeamDetail,
				include: [
					{
						model: Driver,
						attributes: ["id", "firstName", "lastName", "slug", "avatar"],
						through: {
							model: DriverTeamDetail,
							attributes: []
						},
						// Their Current team, wherever it is: a former driver with one still races in Formula 1
						include: [
							{
								model: Team,
								attributes: ["name", "slug", "color"]
							}
						]
					}
				]
			},
			{
				model: Driver,
				attributes: ["slug"],
			},
			{
				model: Standing,
				as: "standings",
				// Its own query: joined, every standing would repeat for each driver of each name
				separate: true,
				order: [["season", "ASC"]]
			}
		]
	});

	if (team === null) return null;

	const { id, isActive, name, fullName, slug, logo, color, worldChampionships, yearOfStart, yearOfEnd, TeamDetails, Drivers, standings } = team.toJSON();
	const driverIds = new Set(TeamDetails.flatMap(({ Drivers: teamDrivers }) => teamDrivers.map(({ id: driverId }) => driverId)));
	const [driverStandings, grandsPrix] = await Promise.all([
		DriverStanding.findAll({
			where: { driverId: [...driverIds] },
			attributes: ["driverId", "season", "teams"]
		}),
		findWonOrPoleGrandsPrix({ winner: { teamSlug: slug }, pole: { poleTeamSlug: slug } })
	]);
	const teamSeasons = findTeamSeasons(driverStandings.map((standing) => standing.toJSON()), slug);
	const { grandPrixWins, polePositions, winsAndPoles } = listTeamWinsAndPoles(grandsPrix, slug);

	return {
		id,
		isActive,
		name,
		fullName,
		slug,
		logo,
		color,
		worldChampionships,
		yearOfStart,
		yearOfEnd,
		teamDetails: TeamDetails.map((teamDetail) => {
			// Its toJSON gives the logo's address
			const { id, name, slug, yearOfStart, yearOfEnd, logo } = teamDetail.toJSON();

			return { id, name, slug, yearOfStart, yearOfEnd, logo };
		}),
		grandPrixWins,
		polePositions,
		drivers: listTeamDrivers(TeamDetails, Drivers.map(({ slug }) => slug), teamSeasons),
		standings: standings.map(({ season, position, points, wins, isExcluded, isFinal, isClinched }) => ({
			season,
			position,
			points,
			wins,
			isExcluded,
			isFinal,
			isTitle: isTitle({ position, isFinal, isClinched })
		})),
		winsAndPoles
	};
}

/**
 * Replaces the Constructors' standings with the ones a refresh sends, and counts each team's Constructors' titles again
 * @param {object[]} teams - The teams, each with their slug and Constructors' standings
 * @returns {Promise<object>} The counts before and after, the titles that changed and the teams the API does not hold, or { error } for standings turned down
 */
async function replaceConstructorsStandings(teams) {
	// Without any standing, the refresh failed: a season always ranks some team
	if (!Array.isArray(teams) || !teams.every(isValidTeamStandings) || !teams.some(({ standings }) => standings.length)) {
		return { error: "Teams must be a list of { slug, standings }, with at least one standing" };
	}

	const knownTeams = await Team.findAll({
		where: { slug: teams.map(({ slug }) => slug) }
	});
	const knownTeamsBySlug = new Map(knownTeams.map((team) => [team.slug, team]));
	const { rows, unknown, titles } = planTeamStandingsRefresh(teams, knownTeams.map(({ id, slug, worldChampionships }) => ({ id, slug, worldChampionships })));
	const before = await Standing.count();

	await sequelize.transaction(async (transaction) => {
		await Standing.destroy({ where: {}, transaction });
		await Standing.bulkCreate(rows, { transaction });

		for (const { slug, worldChampionships: [, worldChampionships] } of titles) {
			await knownTeamsBySlug.get(slug).update({ worldChampionships }, { transaction });
		}
	});

	return {
		standings: [before, rows.length],
		titles,
		unknown
	};
}

module.exports = { listTeams, searchTeams, findTeam, replaceConstructorsStandings };
