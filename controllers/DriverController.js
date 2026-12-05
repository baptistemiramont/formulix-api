const { QueryTypes } = require("sequelize");
const { Driver, DriverStanding, DriverTeamDetail, Team, TeamDetail, sequelize } = require("../models/index.js");
const { CACHE, TABLE_NAMES } = require("../utils/constants.js");
const { listDriverWinsAndPoles } = require("../utils/circuits.js");
const { addFirstWinAndPole, isSameValue } = require("../utils/figures.js");
const { REFRESHED_FIELDS, isValidDriver } = require("../utils/drivers.js");
const { findWonOrPoleGrandsPrix } = require("../services/circuits.js");
const { findDriverAvatar } = require("../utils/functions.js");
const { findAvatarCredit } = require("../utils/portraits.js");
const { LIST_SPECS, listItems } = require("../utils/lists.js");
const { listTeammateDuels, readCareerProgression } = require("../utils/results.js");
const { isTitle, isValidDriverStandings } = require("../utils/standings.js");

/**
 * Finds each driver's latest drivers' standing
 * @returns {Promise<Map<number, { season: number, position: number|null }>>} The latest standing of each driver, by driver id
 */
async function findLatestStandings() {
	const standings = await DriverStanding.findAll({ attributes: ["driverId", "season", "position"], raw: true });
	const latestStandings = new Map();

	for (const standing of standings) {
		if ((latestStandings.get(standing.driverId)?.season ?? 0) < standing.season) latestStandings.set(standing.driverId, standing);
	}

	return latestStandings;
}

/**
 * Orders the drivers: the current grid team by team, then from the latest season raced to the oldest, the best ranked first
 * @param {Map<number, object>} latestStandings - Each driver's latest standing, from findLatestStandings
 * @returns {(a: object, b: object) => number} The comparison of two drivers, each with their Current team
 */
function compareDrivers(latestStandings) {
	return (a, b) => {
		if (a.currentTeam && b.currentTeam && a.currentTeam.slug !== b.currentTeam.slug) return a.currentTeam.slug < b.currentTeam.slug ? -1 : 1;
		if (Boolean(a.currentTeam) !== Boolean(b.currentTeam)) return a.currentTeam ? -1 : 1;

		const [standingA, standingB] = [latestStandings.get(a.id), latestStandings.get(b.id)];
		const seasonOrder = (standingB?.season ?? 0) - (standingA?.season ?? 0);
		const positionOrder = (standingA?.position ?? Infinity) - (standingB?.position ?? Infinity);

		return seasonOrder || positionOrder || a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName);
	};
}

/**
 * Lists every driver, in the order the app shows them
 * @returns {Promise<object[]>} The drivers, each with their Current team
 */
async function listDrivers() {
	const [drivers, latestStandings] = await Promise.all([
		Driver.findAll({
			include: [
				{
					model: Team,
					attributes: ["name", "slug"]
				}
			]
		}),
		findLatestStandings()
	]);

	return drivers.map((driver) => {
		const driverJson = driver.toJSON();

		return {
			id: driverJson.id,
			firstName: driverJson.firstName,
			lastName: driverJson.lastName,
			slug: driverJson.slug,
			avatar: driverJson.avatar,
			avatarCredit: findAvatarCredit(driver.avatar),
			country: driverJson.country,
			worldChampionshipsTitle: driverJson.worldChampionshipsTitle,
			podiums: driverJson.podiums,
			grandPrixParticipation: driverJson.grandPrixParticipation,
			currentTeam: driverJson.Team ? {
				name: driverJson.Team.name,
				slug: driverJson.Team.slug
			} : null
		};
	}).sort(compareDrivers(latestStandings));
}

/**
 * Finds every car of a driver's team at each of their Grands Prix, theirs included
 * @param {number} driverId - The driver's id
 * @returns {Promise<object[]>} The cars, each with its Race result, grid, team and driver
 */
async function findTeamCars(driverId) {
	// The database pairs the results itself: a driver's page reads a few hundred rows rather than whole seasons
	const rows = await sequelize.query(
		`SELECT car.season, car.round, car.result, car.points, car.grid, car.teamName, car.teamSlug, driver.firstName, driver.lastName, driver.slug
		 FROM ${TABLE_NAMES.RACE_RESULTS} own
		 JOIN ${TABLE_NAMES.RACE_RESULTS} car ON car.season = own.season AND car.round = own.round AND car.teamName = own.teamName
		 JOIN ${TABLE_NAMES.DRIVERS} driver ON driver.id = car.driverId
		 WHERE own.driverId = :driverId`,
		{ replacements: { driverId }, type: QueryTypes.SELECT }
	);

	return rows.map(({ firstName, lastName, slug, ...car }) => ({ ...car, driver: { firstName, lastName, slug } }));
}

/**
 * Finds what a driver's page shows: their Figures, Firsts, Recent form, identity, teams, Drivers' standings, Teammate duels, Career progression, Grand Prix wins and Pole positions
 * @param {string} slug - The driver's slug
 * @returns {Promise<object|null>} The driver, or null when no driver has this slug
 */
async function findDriver(slug) {
	const driver = await Driver.findOne({
		where: { slug },
		include: [
			{
				model: TeamDetail,
				attributes: ["id", "name", "slug", "logo"],
				through: {
					model: DriverTeamDetail,
					attributes: []
				},
				include: [
					{
						model: Team,
						attributes: ["slug"]
					}
				]
			},
			{
				model: Team,
				attributes: ["slug"],
			},
			{
				model: DriverStanding,
				as: "standings",
				// Its own query: joined, every standing would repeat for each of the driver's teams
				separate: true,
				order: [["season", "ASC"]]
			}
		]
	});

	if (driver === null) return null;

	const driverJson = driver.toJSON();
	const currentTeamJson = driverJson.Team && driverJson.Team.toJSON();
	const currentTeamSlug = currentTeamJson ? currentTeamJson.slug : null;
	const [wonOrPoleGrandsPrix, teamCars] = await Promise.all([
		findWonOrPoleGrandsPrix({ winner: { driverSlug: slug }, pole: { poleSlug: slug } }),
		findTeamCars(driverJson.id)
	]);
	const { grandPrixWins, polePositions, winsAndPoles } = listDriverWinsAndPoles(wonOrPoleGrandsPrix, slug);

	return {
		id: driverJson.id,
		firstName: driverJson.firstName,
		lastName: driverJson.lastName,
		slug: driverJson.slug,
		avatar: driverJson.avatar,
		avatarCredit: findAvatarCredit(driver.avatar),
		country: driverJson.country,
		worldChampionshipsTitle: driverJson.worldChampionshipsTitle,
		podiums: driverJson.podiums,
		grandPrixParticipation: driverJson.grandPrixParticipation,
		grandPrixWins,
		polePositions,
		fastestLaps: driverJson.fastestLaps,
		retirements: driverJson.retirements,
		bestFinish: driverJson.bestFinish,
		firsts: addFirstWinAndPole(driverJson.firsts, winsAndPoles),
		recentForm: driverJson.recentForm,
		raceNumber: driverJson.raceNumber,
		code: driverJson.code,
		dateOfBirth: driverJson.dateOfBirth,
		wikipediaUrl: driverJson.wikipediaUrl,
		teams: driverJson.TeamDetails.map((teamDetail) => {
			const { id, name, slug, logo, Team } = teamDetail.toJSON();

			return {
				id: id,
				isCurrentTeam: currentTeamSlug === slug,
				name: name,
				slug: slug,
				originalTeamSlug: Team.slug,
				logo: logo
			};
		}),
		standings: driverJson.standings.map(({ season, position, points, wins, isExcluded, isFinal, isClinched, teams }) => ({
			season,
			position,
			points,
			wins,
			isExcluded,
			isFinal,
			isTitle: isTitle({ position, isFinal, isClinched }),
			teams
		})),
		teammateDuels: listTeammateDuels(teamCars, slug),
		// The driver's own cars are among their team's
		careerProgression: readCareerProgression(teamCars.filter(({ driver }) => driver.slug === slug)),
		winsAndPoles
	};
}

const DriverController = {
	async getDrivers(req, res, next) {
		try {
			const drivers = await listDrivers();

			if (!drivers.length) {
				return res.status(404).json({ message: "No driver found" });
			}

			const list = listItems(drivers, req.query, LIST_SPECS.drivers);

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
	async getDriver(req, res, next) {
		try {
			const { slug: querySlug } = req.params;

			if (!querySlug) {
				return res.status(400).json({ message: "Driver slug is required" });
			}

			const driver = await findDriver(querySlug);

			if (driver === null) {
				return res.status(404).json({ message: "No driver found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: driver
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceDrivers(req, res, next) {
		try {
			const { drivers } = req.body || {};

			// Without any driver, the refresh failed: Formulix never forgets the drivers it holds
			if (!Array.isArray(drivers) || !drivers.length || !drivers.every(isValidDriver) ||
				new Set(drivers.map(({ slug }) => slug)).size !== drivers.length) {
				return res.status(400).json({
					message: "Drivers must be a list of { slug, firstName, lastName, country, currentTeam, teams, podiums, grandPrixParticipation, worldChampionshipsTitle, fastestLaps, retirements, bestFinish, firsts, recentForm, raceNumber, code, dateOfBirth, wikipediaUrl }, one per slug"
				});
			}

			const [knownDrivers, teams, teamDetails] = await Promise.all([
				Driver.findAll({ include: [{ model: Team, attributes: ["slug"] }] }),
				Team.findAll({ attributes: ["id", "slug"] }),
				TeamDetail.findAll({ attributes: ["id", "slug"] })
			]);
			const knownDriversBySlug = new Map(knownDrivers.map((driver) => [driver.slug, driver]));
			const teamIds = new Map(teams.map(({ id, slug }) => [slug, id]));
			const teamDetailIds = new Map(teamDetails.map(({ id, slug }) => [slug, id]));
			const unknownTeams = new Set();
			const created = [];
			const updated = [];
			const unchanged = [];
			const teamsBefore = await DriverTeamDetail.count();
			let teamsAfter = 0;

			await sequelize.transaction(async (transaction) => {
				for (const entry of drivers) {
					if (entry.currentTeam && !teamIds.has(entry.currentTeam)) unknownTeams.add(entry.currentTeam);

					const fields = {
						...Object.fromEntries(REFRESHED_FIELDS.map((field) => [field, entry[field]])),
						avatar: findDriverAvatar(entry.slug),
						currentTeamId: teamIds.get(entry.currentTeam) ?? null
					};
					const driver = knownDriversBySlug.get(entry.slug);

					if (!driver) {
						created.push(entry.slug);
						knownDriversBySlug.set(entry.slug, await Driver.create({ slug: entry.slug, ...fields }, { transaction }));
						continue;
					}

					const changes = [...REFRESHED_FIELDS, "avatar"].filter((field) => !isSameValue(driver[field], fields[field])).map((field) => [field, [driver[field], fields[field]]]);

					if (driver.currentTeamId !== fields.currentTeamId) {
						changes.push(["currentTeam", [driver.Team?.slug ?? null, teamIds.has(entry.currentTeam) ? entry.currentTeam : null]]);
					}

					if (!changes.length) {
						unchanged.push(entry.slug);
						continue;
					}

					updated.push({ slug: entry.slug, changes: Object.fromEntries(changes) });
					await driver.update(fields, { transaction });
				}

				const rows = drivers.flatMap(({ slug, teams: teamSlugs }) => teamSlugs.flatMap((teamSlug) => {
					if (!teamDetailIds.has(teamSlug)) {
						unknownTeams.add(teamSlug);
						return [];
					}

					return [{ driverId: knownDriversBySlug.get(slug).id, teamDetailId: teamDetailIds.get(teamSlug) }];
				}));

				// A driver Formulix holds without the refresh sending them keeps their teams
				const sentIds = drivers.map(({ slug }) => knownDriversBySlug.get(slug).id);

				await DriverTeamDetail.destroy({ where: { driverId: sentIds }, transaction });
				await DriverTeamDetail.bulkCreate(rows, { transaction });
				teamsAfter = await DriverTeamDetail.count({ transaction });
			});

			return res.status(200).json({
				message: "ok",
				data: {
					created,
					updated,
					unchanged: unchanged.length,
					teams: [teamsBefore, teamsAfter],
					unknownTeams: [...unknownTeams]
				}
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceStandings(req, res, next) {
		try {
			const { drivers } = req.body || {};

			// Without any standing, the refresh failed: every followed driver raced some season
			if (!Array.isArray(drivers) || !drivers.every(isValidDriverStandings) || !drivers.some(({ standings }) => standings.length)) {
				return res.status(400).json({
					message: "Drivers must be a list of { slug, standings }, with at least one standing"
				});
			}

			const knownDrivers = await Driver.findAll({
				where: { slug: drivers.map(({ slug }) => slug) }
			});
			const knownDriversBySlug = new Map(knownDrivers.map((driver) => [driver.slug, driver]));
			const unknown = drivers.filter(({ slug }) => !knownDriversBySlug.has(slug)).map(({ slug }) => slug);
			const rows = drivers.filter(({ slug }) => knownDriversBySlug.has(slug)).flatMap(({ slug, standings }) => {
				return standings.map((standing) => ({ ...standing, driverId: knownDriversBySlug.get(slug).id }));
			});
			const before = await DriverStanding.count();

			await sequelize.transaction(async (transaction) => {
				await DriverStanding.destroy({ where: {}, transaction });
				await DriverStanding.bulkCreate(rows, { transaction });
			});

			return res.status(200).json({
				message: "ok",
				data: {
					standings: [before, rows.length],
					unknown
				}
			});
		} catch (error) {
			return next(error);
		}
	},
};

module.exports = { DriverController, listDrivers, findDriver };