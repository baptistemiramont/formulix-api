const { Driver, DriverStanding, DriverTeamDetail, Team, TeamDetail, sequelize } = require("../models/index.js");
const { isTitle, isValidDriverStandings } = require("../utils/standings.js");

const DriverController = {
	async getDrivers(req, res) {
		try {
			const drivers = await Driver.findAll({
				include: [
					{
						model: Team,
						attributes: ["name", "slug"]
					}
				]
			});

			if (!drivers.length) {
				return res.status(404).json({ message: "No driver found" });
			}

			const driversWithTeam = drivers.map((driver) => {
				const driverJson = driver.toJSON();

				return {
					id: driverJson.id,
					firstName: driverJson.firstName,
					lastName: driverJson.lastName,
					slug: driverJson.slug,
					avatar: driverJson.avatar,
					country: driverJson.country,
					worldChampionshipsTitle: driverJson.worldChampionshipsTitle,
					podiums: driverJson.podiums,
					grandPrixParticipation: driverJson.grandPrixParticipation,
					currentTeam: driverJson.Team ? {
						name: driverJson.Team.name,
						slug: driverJson.Team.slug
					} : null
				};
			}).sort((a, b) => {
				if (a.currentTeam === null && b.currentTeam !== null) return 1;
				if (a.currentTeam !== null && b.currentTeam === null) return -1;

				if (a.currentTeam && b.currentTeam) {
					if (a.currentTeam.slug < b.currentTeam.slug) return -1;
					if (a.currentTeam.slug > b.currentTeam.slug) return 1;
				}

				return 0;
			});

			return res.status(200).json({
				message: "ok",
				data: driversWithTeam
			});
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
	async getDriver(req, res) {
		try {
			const { slug: querySlug } = req.params;

			if (!querySlug) {
				return res.status(400).json({ message: "Driver slug is required" });
			}

			const driver = await Driver.findOne({
				where: { slug: querySlug },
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

			if (driver === null) {
				return res.status(404).json({ message: "No driver found" });
			}

			const driverJson = driver.toJSON();
			const currentTeamJson = driverJson.Team && driverJson.Team.toJSON();
			const currentTeamSlug = currentTeamJson ? currentTeamJson.slug : null;

			const driverWithTeams = {
				id: driverJson.id,
				firstName: driverJson.firstName,
				lastName: driverJson.lastName,
				slug: driverJson.slug,
				avatar: driverJson.avatar,
				country: driverJson.country,
				worldChampionshipsTitle: driverJson.worldChampionshipsTitle,
				podiums: driverJson.podiums,
				grandPrixParticipation: driverJson.grandPrixParticipation,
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
				standings: driverJson.standings.map(({ season, position, points, wins, isExcluded, isFinal, teams }) => ({
					season,
					position,
					points,
					wins,
					isExcluded,
					isFinal,
					isTitle: isTitle({ position, isFinal }),
					teams
				})),
			};

			return res.status(200).json({
				message: "ok",
				data: driverWithTeams
			});
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
	async replaceStandings(req, res) {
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
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
};

module.exports = { DriverController };