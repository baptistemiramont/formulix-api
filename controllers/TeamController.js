const { Driver, DriverStanding, DriverTeamDetail, Standing, TeamDetail, Team, sequelize } = require("../models/index.js");
const { CACHE } = require("../utils/constants.js");
const { listTeamWinsAndPoles } = require("../utils/circuits.js");
const { formatDriverAvatar } = require("../utils/functions.js");
const { findAvatarCredit } = require("../utils/portraits.js");
const { LIST_SPECS, listItems } = require("../utils/lists.js");
const { countTitles, findTeamSeasons, isTitle, isValidTeamStandings } = require("../utils/standings.js");
const { compareTeamDrivers } = require("../utils/teams.js");
const { findWonOrPoleGrandsPrix } = require("../services/circuits.js");

/**
 * Lists every team, in the order the app shows them: the grid first, then the teams that left it, the latest first
 * @returns {Promise<object[]>} The teams
 */
async function listTeams() {
	const teams = await Team.findAll({ order: [["id", "ASC"]] });

	return teams.map((team) => {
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
	}).sort((a, b) => {
		if (a.isActive && !b.isActive) return -1;
		if (!a.isActive && b.isActive) return 1;
		// The grid keeps its own order, the teams that left it follow, the latest first
		if (a.isActive) return 0;
		return b.yearOfEnd - a.yearOfEnd || b.yearOfStart - a.yearOfStart;
	});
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

	const currentDrivers = Drivers.map(({ slug }) => slug);
	const mappedDrivers = new Map();
	const teamWithDetails = {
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
	};

	teamWithDetails.teamDetails = TeamDetails.map((teamDetail) => {
		const { id, name, slug, yearOfStart, yearOfEnd, logo, Drivers } = teamDetail.toJSON();

		Drivers.forEach((driver) => {
			mappedDrivers.set(driver.slug, {
				id: driver.id,
				firstName: driver.firstName,
				lastName: driver.lastName,
				slug: driver.slug,
				avatar: driver.avatar,
				currentTeam: driver.Team && { name: driver.Team.name, slug: driver.Team.slug, color: driver.Team.color }
			});
		});

		return { id, name, slug, yearOfStart, yearOfEnd, logo };
	});

	const [driverStandings, grandsPrix] = await Promise.all([
		DriverStanding.findAll({
			where: { driverId: Array.from(mappedDrivers.values(), ({ id }) => id) },
			attributes: ["driverId", "season", "teams"]
		}),
		findWonOrPoleGrandsPrix({ winner: { teamSlug: slug }, pole: { poleTeamSlug: slug } })
	]);
	const teamSeasons = findTeamSeasons(driverStandings.map((standing) => standing.toJSON()), slug);
	const { grandPrixWins, polePositions, winsAndPoles } = listTeamWinsAndPoles(grandsPrix, slug);

	teamWithDetails.grandPrixWins = grandPrixWins;
	teamWithDetails.polePositions = polePositions;

	teamWithDetails.drivers = Array.from(mappedDrivers, ([, driver]) => ({
		id: driver.id,
		isCurrentDriver: currentDrivers.includes(driver.slug),
		firstName: driver.firstName,
		lastName: driver.lastName,
		slug: driver.slug,
		avatar: formatDriverAvatar(driver.avatar),
		avatarCredit: findAvatarCredit(driver.avatar),
		currentTeam: driver.currentTeam,
		// The seasons the driver raced for the team, under any of its names
		firstSeason: teamSeasons.get(driver.id)?.firstSeason ?? null,
		lastSeason: teamSeasons.get(driver.id)?.lastSeason ?? null
	})).sort(compareTeamDrivers);

	teamWithDetails.standings = standings.map(({ season, position, points, wins, isExcluded, isFinal, isClinched }) => ({
		season,
		position,
		points,
		wins,
		isExcluded,
		isFinal,
		isTitle: isTitle({ position, isFinal, isClinched })
	}));
	teamWithDetails.winsAndPoles = winsAndPoles;

	return teamWithDetails;
}

const TeamController = {
	async getTeams(req, res, next) {
		try {
			const teams = await listTeams();

			if (!teams.length) {
				return res.status(404).json({ message: "No team found" });
			}

			const list = listItems(teams, req.query, LIST_SPECS.teams);

			if (list.error) {
				return res.status(400).json({ message: list.error });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				...list
			});
		} catch (error) {
			return next(error);
		}
	},
	async getTeam(req, res, next) {
		try {
			const team = await findTeam(req.params.slug);

			if (team === null) {
				return res.status(404).json({ message: "No team found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: team
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceStandings(req, res, next) {
		try {
			const { teams } = req.body || {};

			// Without any standing, the refresh failed: a season always ranks some team
			if (!Array.isArray(teams) || !teams.every(isValidTeamStandings) || !teams.some(({ standings }) => standings.length)) {
				return res.status(400).json({
					message: "Teams must be a list of { slug, standings }, with at least one standing"
				});
			}

			const knownTeams = await Team.findAll({
				where: { slug: teams.map(({ slug }) => slug) }
			});
			const knownTeamsBySlug = new Map(knownTeams.map((team) => [team.slug, team]));
			const unknown = teams.filter(({ slug }) => !knownTeamsBySlug.has(slug)).map(({ slug }) => slug);
			const trackedTeams = teams.filter(({ slug }) => knownTeamsBySlug.has(slug));
			const rows = trackedTeams.flatMap(({ slug, standings }) => standings.map((standing) => ({
				...standing,
				teamId: knownTeamsBySlug.get(slug).id
			})));
			const titles = [];
			const before = await Standing.count();

			await sequelize.transaction(async (transaction) => {
				await Standing.destroy({ where: {}, transaction });
				await Standing.bulkCreate(rows, { transaction });

				for (const { slug, standings } of trackedTeams) {
					const team = knownTeamsBySlug.get(slug);
					const worldChampionships = countTitles(standings);

					if (team.worldChampionships === worldChampionships) continue;

					titles.push({ slug, worldChampionships: [team.worldChampionships, worldChampionships] });
					await team.update({ worldChampionships }, { transaction });
				}
			});

			return res.status(200).json({
				message: "ok",
				data: {
					standings: [before, rows.length],
					titles,
					unknown
				}
			});
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { TeamController, listTeams, findTeam };