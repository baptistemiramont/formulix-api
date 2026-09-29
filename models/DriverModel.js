const { Model } = require("sequelize");
const { RESOURCES_PATH } = require("../utils/constants.js");

module.exports = (sequelize, DataTypes) => {
	class Driver extends Model {
		static associate(models) {
			this.belongsTo(models.Team, {
				foreignKey: "currentTeamId",
			});
			this.belongsToMany(models.TeamDetail, {
				through: models.DriverTeamDetail,
				foreignKey: "driverId"
			});
			this.hasMany(models.DriverStanding, {
				foreignKey: "driverId",
				as: "standings"
			});
		}

		toJSON() {
			return {
				...this.get(),
				avatar: `${process.env.API_URL}${RESOURCES_PATH.DRIVERS_ASSETS}/${this.avatar}`,
				createdAt: undefined,
				updatedAt: undefined
			};
		}
	}

	Driver.init({
		currentTeamId: {
			type: DataTypes.INTEGER.UNSIGNED,
			references: {
				model: "Team",
				key: "id"
			},
		},
		firstName: {
			type: DataTypes.STRING,
			validate: {
				notEmpty: true,
			},
		},
		lastName: {
			type: DataTypes.STRING,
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
		avatar: {
			type: DataTypes.STRING,
			validate: {
				notEmpty: true,
			},
		},
		country: {
			type: DataTypes.STRING,
			validate: {
				notEmpty: true,
			},
		},
		worldChampionshipsTitle: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
		podiums: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
		grandPrixParticipation: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
		// The number the driver races under today, 1 when the world champion takes it
		raceNumber: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
		code: {
			type: DataTypes.STRING(3),
			allowNull: true,
		},
		dateOfBirth: {
			type: DataTypes.DATEONLY,
			allowNull: true,
		},
		wikipediaUrl: {
			type: DataTypes.STRING,
			allowNull: true,
		}
	}, {
		sequelize,
		modelName: "Driver",
		timestamps: true,
	}
	);

	return Driver;
};