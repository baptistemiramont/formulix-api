const { sequelize, Driver, Team } = require("../models/index.js");

const TeamController = {
	async index(req, res) {
		try {
			const teams = await Team.findAll();

			if (!teams.length) {
				return res.status(204).json({ message: "No team found" });
			}

			return res.status(200).json({
				message: "ok",
				data: teams
			});
		} catch (error) {
			return res.json({
				message: "Error finding teams",
				error,
			});
		}
	},
	async show(req, res) {
		try {
			const team = await Team.findByPk(req.params.id, {
				include: {
					model: Driver,
					through: { attributes: [] }
				}
			});
			if (team === null) {
				return res.status(204).json({ message: "No team found" });
			}

			return res.status(200).json({
				message: "ok",
				data: team
			});
		} catch (error) {
			return res.json({
				message: "Error finding team",
				error
			});
		}
	},
	async store(req, res) {
		try {
			const transaction = await sequelize.transaction();

			try {
				const team = await Team.create(req.body, { transaction });

				if (req.body.driverIds) {
					const drivers = await Driver.findAll({
						where: { id: req.body.driverIds },
						transaction
					});

					for (const driver of drivers) {
						await team.addDriver(driver, { transaction });
					}
				}

				await transaction.commit();

				return res.status(201).json({
					message: "Team created successfully",
					data: team
				});
			} catch (error) {
				// If there's an error, roll back the transaction
				await transaction.rollback();

				return res.json({
					message: "Error creating team",
					error
				});
			}
		} catch (error) {
			return res.json({
				message: "Error creating team",
				error
			});
		}
	},
	async update(req, res) {
		try {
			await Team.update(req.body, { where: { id: req.params.id } });

			return res.status(200).json({ message: "Team updated successfully" });
		} catch (error) {
			return res.status(400).json({
				message: "Error updating team",
				error
			});
		}
	},
	async delete(req, res) {
		try {
			await Team.destroy({ where: { id: req.params.id } });

			return res.status(200).json({ message: "Team deleted successfully" });
		} catch (error) {
			return res.status(400).json({
				message: "Error deleting team",
				error
			});
		}
	},
};

module.exports = { TeamController };