const { Team, Driver } = require("../models/index.js");

const TeamController = {
	async index(req, res) {
		try {
			const teams = await Team.findAll({ attributes: { exclude: ["createdAt", "updatedAt"] } });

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
				error
			});
		}
	},
	async show(req, res) {
		try {
			const team = await Team.findByPk(req.params.id, {
				attributes: { exclude: ["createdAt", "updatedAt"] },
				include: {
					model: Driver,
					attributes: { exclude: ["createdAt", "updatedAt"] },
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
	async create(req, res) {
		try {
			const team = await Team.create(req.body);

			return res.status(201).json({
				message: "Team created successfully",
				data: team
			});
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