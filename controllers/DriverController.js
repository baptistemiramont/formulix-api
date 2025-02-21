const { sequelize, Driver, Team } = require("../models/index.js");

const DriverController = {
	async getDrivers(req, res) {
		try {
			const drivers = await Driver.findAll({
				include: {
					model: Team,
					through: {
						attributes: ["isActive"]
					},
					attributes: ["name", "slug"]
				}
			});

			if (!drivers.length) {
				return res.status(404).json({ message: "No driver found" });
			}

			const driversWithTeam = drivers.map((driver) => {
				const {
					id,
					firstName,
					lastName,
					avatar,
					country,
					worldChampionshipsTitle,
					podiums,
					grandPrixParticipation,
					Teams
				} = driver.toJSON();

				const activeTeam = Teams.find((team) => {
					const { Driver_Team } = team.toJSON();
					const { isActive } = Driver_Team.toJSON();

					return isActive;
				});

				return {
					id,
					firstName,
					lastName,
					avatar,
					country,
					worldChampionshipsTitle,
					podiums,
					grandPrixParticipation,
					currentTeam: {
						name: activeTeam ? activeTeam.name : "No team",
						slug: activeTeam ? activeTeam.slug : "no-team"
					},
					formerTeams: Teams.filter((team) => {
						const { Driver_Team } = team.toJSON();
						const { isActive } = Driver_Team.toJSON();

						return !isActive;
					}).map((team) => {
						const { name, slug } = team.toJSON();

						return { name, slug };
					})
				};
			});

			return res.status(200).json({
				message: "ok",
				data: driversWithTeam
			});
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async getDriversByFilter(req, res) {
		try {
			const { teamName, withoutActiveDrivers } = req.query;

			if (!teamName) {
				return res.status(400).json({ message: "Invalid filter" });
			}

			const team = await Team.findOne({ where: { slug: teamName } });

			if (!team) {
				return res.status(404).json({ message: "Team not found" });
			}

			const isActive = withoutActiveDrivers === "true" ? {} : { isActive: true };

			const drivers = await Driver.findAll({
				include: {
					model: Team,
					where: {
						slug: teamName,
					},
					through: {
						where: isActive,
						attributes: ["isActive"]
					},
					attributes: ["name"]
				}
			});

			const driversWithTeam = drivers.map((driver) => {
				const {
					id,
					firstName,
					lastName,
					avatar,
					country,
					worldChampionshipsTitle,
					podiums,
					grandPrixParticipation,
					Teams
				} = driver.toJSON();

				const activeTeam = Teams.find((team) => {
					const { Driver_Team } = team.toJSON();
					const { isActive } = Driver_Team.toJSON();

					return isActive;
				});

				const team = activeTeam ? activeTeam.name : "No team";

				return {
					id,
					firstName,
					lastName,
					avatar,
					country,
					worldChampionshipsTitle,
					podiums,
					grandPrixParticipation,
					team
				};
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
			let driver = await Driver.findByPk(req.params.id, {
				include: {
					model: Team,
					attributes: ["id", "name", "favicon"],
					through: { attributes: ["isActive"] }
				}
			});

			if (driver === null) {
				return res.status(404).json({ message: "No driver found" });
			}

			const {
				id,
				firstName,
				lastName,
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