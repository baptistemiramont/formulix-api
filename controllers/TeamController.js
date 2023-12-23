const { Driver, Team } = require("../models/index.js");

const TeamController = {
	async index(req, res) {
		try {
			const teams = await Team.findAll();

			if (!teams.length) {
				return res.status(404).json({ message: "No team found" });
			}

			return res.status(200).json({
				message: "ok",
				data: teams
			});
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async show(req, res) {
		try {
			const team = await Team.findByPk(req.params.id, {
				include: {
					model: Driver,
					through: {
						where: { isActive: true },
						attributes: []
					}
				}
			});

			if (team === null) {
				return res.status(404).json({ message: "No team found" });
			}

			return res.status(200).json({
				message: "ok",
				data: team
			});
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async store(req, res) {
		try {
			const team = await Team.create(req.body);

			return res.status(201).json({
				message: "Team created successfully",
				data: team
			});
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async update(req, res) {
		try {
			await Team.update(req.body, { where: { id: req.params.id } });

			return res.status(200).json({ message: "Team updated successfully" });
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async delete(req, res) {
		try {
			await Team.destroy({ where: { id: req.params.id } });

			return res.status(200).json({ message: "Team deleted successfully" });
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
};

module.exports = { TeamController };