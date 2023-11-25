const { DataTypes } = require("sequelize");
const { sequelize } = require("../database/index.js");
const { Driver } = require("./DriverModel.js");
const { Team } = require("./TeamModel.js");

const DriverTeam = sequelize.define("DriverTeam", {
	driverId: {
		type: DataTypes.INTEGER.UNSIGNED,
		primaryKey: true,
		references: { model: Driver, key: "id" },
	},
	teamId: {
		type: DataTypes.INTEGER.UNSIGNED,
		primaryKey: true,
		references: { model: Team, key: "id" },
	},
	isActive: {
		type: DataTypes.BOOLEAN,
		allowNull: false,
		defaultValue: false
	}
}, {
	timestamps: false,
});

module.exports = { DriverTeam };