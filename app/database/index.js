const { Sequelize } = require("sequelize");

const sequelize = new Sequelize(process.env.DB_NAME, process.env.DB_USER, process.env.DB_PASSWORD, {
	host: "db", // This is the name of the service in the compose.yml
	dialect: "mysql"
});


module.exports = { sequelize };