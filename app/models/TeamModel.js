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
			allowNull: false,
			validate: {
				notEmpty: true
			}
		},
		fullName: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true
			}
		},
		worldChampionships: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			validate: {
				isInt: true,
				min: 0
			}
		},
		firstTeamEntry: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			validate: {
				isInt: true,
				min: 0
			}
		}
	},
	{
		timestamps: true,
	}
);

module.exports = { Team };