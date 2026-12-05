const { findCircuit, replaceCircuits, searchCircuits } = require("../services/circuits.js");
const { CACHE } = require("../utils/constants.js");

const CircuitController = {
	async getCircuits(req, res, next) {
		try {
			const list = await searchCircuits(req.query);

			if (list === null) {
				return res.status(404).json({ message: "No circuit found" });
			}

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
	async getCircuit(req, res, next) {
		try {
			const circuit = await findCircuit(req.params.slug);

			if (circuit === null) {
				return res.status(404).json({ message: "No circuit found" });
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).json({
				message: "ok",
				data: circuit
			});
		} catch (error) {
			return next(error);
		}
	},
	async replaceCircuits(req, res, next) {
		try {
			const report = await replaceCircuits(req.body?.circuits);

			if (report.error) {
				return res.status(400).json({ message: report.error });
			}

			return res.status(200).json({ message: "ok", data: report });
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { CircuitController };
