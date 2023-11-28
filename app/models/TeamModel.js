const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class Team extends Model {
		static associate(models) {
			this.belongsToMany(models.Driver, {
				through: models.Driver_Team,
				foreignKey: "teamId",
			});
		}
	}

	Team.init({
		name: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		fullName: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		worldChampionships: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
		firstTeamEntry: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
	}, {
		sequelize,
		modelName: "Team",
		timestamps: true,
	});

	return Team;
};