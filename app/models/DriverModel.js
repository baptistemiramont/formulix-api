const { DataTypes } = require("sequelize");
const { sequelize } = require("../database/index.js");

const Driver = sequelize.define("Driver",
	{
		id: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			autoIncrement: true,
			allowNull: false
		},
		firstName: {
			type: DataTypes.STRING,
			allowNull: false
		},
		lastName: {
			type: DataTypes.STRING,
			allowNull: false
		},
		country: {
			type: DataTypes.STRING,
			allowNull: false
		},
		worldChampionshipsTitle: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false
		},
		podiums: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false
		},
		grandPrixParticipation: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false
		},
		currentTeamId: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true
		}
	},
	{
		timestamps: true,
	}
);

module.exports = { Driver };