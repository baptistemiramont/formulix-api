const { Model } = require("sequelize");

// A driver's Drivers' standing as it stood after a Round
module.exports = (sequelize, DataTypes) => {
	class DriverRoundStanding extends Model {
		static associate(models) {
			this.belongsTo(models.Driver, {
				foreignKey: "driverId"
			});
		}
	}

	DriverRoundStanding.init({
		driverId: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			references: {
				model: "Driver",
				key: "id"
			},
		},
		season: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
		},
		round: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
		},
		// Null when unclassified: excluded or disqualified from the championship
		position: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
		points: {
			type: DataTypes.FLOAT,
			allowNull: false,
		},
	}, {
		sequelize,
		modelName: "DriverRoundStanding",
		timestamps: true,
	});

	return DriverRoundStanding;
};
