const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class Driver extends Model {
		static associate(models) {
			this.belongsToMany(models.Team, {
				through: models.Driver_Team,
				foreignKey: "driverId",
			});
		}

		toJSON() {
			return {
				...this.get(),
				avatar: `/assets/images/drivers/${this.avatar}`,
				createdAt: undefined,
				updatedAt: undefined
			};
		}
	}

	Driver.init({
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
		}
	}, {
		sequelize,
		modelName: "Driver",
		timestamps: true,
	}
	);

	return Driver;
};