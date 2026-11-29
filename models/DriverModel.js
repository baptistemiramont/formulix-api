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
		// Null for a driver without a Grand Prix since 2004, when race results start giving every fastest lap
		fastestLaps: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
		retirements: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
		// The highest place at the end of a race and how many times: { position, count }, null for a driver never classified
		bestFinish: {
			type: DataTypes.JSON,
			allowNull: true,
		},
		// The first GP start and Podium, each Grand Prix with its circuit: the first win and pole come from the Grands Prix
		firsts: {
			type: DataTypes.JSON,
			allowNull: true,
		},
		// The latest five Grands Prix with their result, null for a driver without a Current team
		recentForm: {
			type: DataTypes.JSON,
			allowNull: true,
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