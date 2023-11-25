const { Driver, Team } = require("../models/index.js");

const DriverController = {
	async index(req, res) {
		try {
			const drivers = await Driver.findAll({ attributes: { exclude: ["createdAt", "updatedAt"] } });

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
				attributes: { exclude: ["createdAt", "updatedAt"] },
				include: {
					model: Team,
					attributes: { exclude: ["createdAt", "updatedAt"] },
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
	async create(req, res) {
		try {
			const driver = await Driver.create(req.body);

			return res.status(201).json({
				message: "Driver created successfully",
				data: driver
			});
		} catch (error) {
			return res.json({
				message: "Error creating driver",
				error
			});
		}
	},
	async update(req, res) {
		try {
			await Driver.update(req.body, { where: { id: req.params.id } });

			return res.status(200).json({ message: "Driver updated successfully" });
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