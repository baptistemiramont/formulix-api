const { sequelize } = require("../database/index.js");

const HealthController = {
	/**
	 * Tells whether the API serves and reaches its database through its own user, for the container's healthcheck
	 */
	async getHealth(req, res) {
		try {
			// Out of the development logs, which would show it every 30 seconds
			await sequelize.authenticate({ logging: false });

			return res.status(200).json({ message: "ok" });
		} catch (error) {
			// The cause goes to the logs, not to an answer anyone may read
			console.error(`Health check failed: ${error.message}`);

			return res.status(503).json({ message: "Database not reached" });
		}
	}
};

module.exports = { HealthController };
