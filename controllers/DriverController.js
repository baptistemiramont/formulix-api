const { sequelize, Driver, Team } = require("../models/index.js");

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
			return res.status(500).json({ message: error });
		}
	},
	async getDriver(req, res) {
		try {
			let driver = await Driver.findOne({
				where: { slug: req.params.slug },
				include: {
					model: Team,
					attributes: ["id", "slug", "name", "favicon"],
					through: { attributes: ["isActive"], where: {} }
				}
			});

			console.log(driver);

			if (driver === null) {
				return res.status(404).json({ message: "No driver found" });
			}

			const {
				id,
				firstName,
				lastName,
				slug,
				avatar,
				country,
				worldChampionshipsTitle,
				podiums,
				grandPrixParticipation,
				Teams
			} = driver.toJSON();

			driver = {
				id,
				firstName,
				lastName,
				slug,
				avatar,
				country,
				worldChampionshipsTitle,
				podiums,
				grandPrixParticipation,
				teams: Teams.map((team) => {
					const { isActive } = team.Driver_Team;

					return {
						id: team.id,
						name: team.name,
						slug: team.slug,
						favicon: `/assets/images/teams/${team.favicon}`,
						isCurrentTeam: isActive
					};
				}
				)
			};

			return res.status(200).json({
				message: "ok",
				data: driver
			});
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async createDriver(req, res) {
		try {
			const transaction = await sequelize.transaction();

			try {
				const driver = await Driver.create(req.body, { transaction });

				if (req.body.teams) {
					const teams = await Team.findAll({
						where: { id: req.body.teams },
						transaction
					});

					for (const team of teams) {
						await team.addDriver(driver, { transaction });
					}
				}

				await transaction.commit();

				return res.status(201).json({
					message: "Driver created successfully",
					data: driver
				});
			} catch (error) {
				await transaction.rollback();

				return res.status(500).json({ message: error });
			}
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async updateDriver(req, res) {
		try {
			const transaction = await sequelize.transaction();

			try {
				const { id: driverId } = req.params;
				const { teams: teamIds } = req.body;

				const driver = await Driver.findByPk(driverId);

				if (!driver) {
					return res.status(404).json({ message: "Driver not found" });
				}

				await driver.update(req.body, { transaction });

				if (teamIds) {
					const teams = await Team.findAll({ where: { id: teamIds } });

					if (teams.length !== teamIds.length) {
						throw new Error("One or more team ids are invalid");
					}

					await driver.setTeams(teams, { transaction });
				}

				await transaction.commit();

				return res.status(200).json({ message: "Driver updated successfully" });
			} catch (error) {
				await transaction.rollback();

				return res.status(500).json({ message: error });
			}
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async deleteDriver(req, res) {
		try {
			await Driver.destroy({ where: { id: req.params.id } });

			return res.status(200).json({ message: "Driver deleted successfully" });
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
};

module.exports = { DriverController };