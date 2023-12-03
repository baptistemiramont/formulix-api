const { sequelize, Driver, Team } = require("../models/index.js");

const DriverController = {
	async index(req, res) {
		try {
			const drivers = await Driver.findAll();

			if (!drivers.length) {
				return res.status(204).json({ message: "No driver found" });
			}

			return res.status(200).json({
				message: "ok",
				data: drivers
			});
		} catch (error) {
			return res.json({
				message: "Error finding drivers",
				error
			});
		}
	},
	async show(req, res) {
		try {
			const driver = await Driver.findByPk(req.params.id, {
				include: {
					model: Team,
					through: { attributes: [] }
				}
			});

			if (driver === null) {
				return res.status(204).json({ message: "No driver found" });
			}

			return res.status(200).json({
				message: "ok",
				data: driver
			});
		} catch (error) {
			return res.json({
				message: "Error finding driver",
				error
			});
		}
	},
	async store(req, res) {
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

				return res.json({
					message: "Error creating driver",
					error
				});
			}
		} catch (error) {
			return res.json({
				message: "Error creating driver",
				error
			});
		}
	},
	async update(req, res) {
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

				return res.status(200).json({
					message: "Driver updated successfully",
					data: driver
				});
			} catch (error) {
				await transaction.rollback();

				return res.status(500).json({
					message: "Error updating driver",
					error
				});
			}
		} catch (error) {
			return res.status(400).json({
				message: "Error updating driver",
				error
			});
		}
	},
	async delete(req, res) {
		try {
			await Driver.destroy({ where: { id: req.params.id } });

			return res.status(200).json({ message: "Driver deleted successfully" });
		} catch (error) {
			return res.status(400).json({
				message: "Error deleting driver",
				error
			});
		}
	},
};

module.exports = { DriverController };