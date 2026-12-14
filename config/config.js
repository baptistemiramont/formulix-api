// sequelize-cli reads the block of NODE_ENV, which the migrations' one-off container leaves unset: development, in production too
module.exports = {
	development: {
		username: process.env.DB_USER,
		password: process.env.DB_PASSWORD,
		database: process.env.DB_NAME,
		host: process.env.DB_HOST,
		dialect: process.env.DB_DIALECT,
		// The same public key retrieval as the API's connection (database/index.js)
		dialectOptions: { allowPublicKeyRetrieval: true }
	}
};
