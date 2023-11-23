module.exports = {
	development: {
		username: "root",
		password: process.env.DB_ROOT_PASSWORD || null,
		database: process.env.DB_NAME || "database_development",
		host: process.env.DB_HOST || "127.0.0.1",
		dialect: process.env.DB_DIALECT || "mysql"
	}
};