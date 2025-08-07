const { Driver, DriverTeamDetail, Team, TeamDetail } = require("../models/index.js");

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
};

module.exports = { DriverController };