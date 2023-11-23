const { DataTypes } = require("sequelize");
const { sequelize } = require("../database/index.js");

const Team = sequelize.define("Team",
	{
		id: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			autoIncrement: true,
			allowNull: false
		},
		name: {
			type: DataTypes.STRING,
			allowNull: false
		},
		fullName: {
			type: DataTypes.STRING,
			allowNull: false
		},
		worldChampionships: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false
		},
		firstTeamEntry: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false
		}
	},
	{
		timestamps: true,
	}
);

module.exports = { Team };