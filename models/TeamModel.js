const { Model } = require("sequelize");
const { RESOURCES_PATH } = require("../utils/constants.js");

module.exports = (sequelize, DataTypes) => {
	class Team extends Model {
		static associate(models) {
			this.hasMany(models.Driver, {
				foreignKey: "currentTeamId"
			});
			this.hasMany(models.TeamName, {
				foreignKey: "teamId",
			});
			this.hasMany(models.ConstructorsStanding, {
				foreignKey: "teamId",
				as: "standings"
			});
		}

		toJSON() {
			return {
				...this.get(),
				logo: `${process.env.API_URL}${RESOURCES_PATH.TEAMS_ASSETS}/${this.logo}`,
				createdAt: undefined,
				updatedAt: undefined
			};
		}
	}

	Team.init({
		isActive: {
			type: DataTypes.BOOLEAN,
			defaultValue: true,
			allowNull: false,
		},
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
		slug: {
			type: DataTypes.STRING,
			unique: true,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		logo: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		color: {
			type: DataTypes.STRING(6),
			allowNull: false,
			validate: {
				is: {
					args: /^[A-Fa-f0-9]{6}$/,
				},
				notEmpty: true,
			},
		},
		constructorsTitles: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
		yearOfStart: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				max: new Date().getFullYear(),
			},
		},
		yearOfEnd: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
			validate: {
				isInt: true,
				max: new Date().getFullYear(),
			},
		},
	}, {
		sequelize,
		modelName: "Team",
		timestamps: true,
	});

	return Team;
};