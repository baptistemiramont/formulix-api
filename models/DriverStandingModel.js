const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class DriverStanding extends Model {
		static associate(models) {
			this.belongsTo(models.Driver, {
				foreignKey: "driverId"
			});
		}
	}

	DriverStanding.init({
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
		// Null when unclassified: excluded or disqualified from the championship
		position: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
		points: {
			type: DataTypes.FLOAT,
			allowNull: false,
		},
		wins: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
		},
		isExcluded: {
			type: DataTypes.BOOLEAN,
			allowNull: false,
		},
		// False while the season is running: the standing can still change
		isFinal: {
			type: DataTypes.BOOLEAN,
			allowNull: false,
		},
		// The teams the driver raced for that season, in order: the season goes with the last one
		teams: {
			type: DataTypes.JSON,
			allowNull: false,
		},
	}, {
		sequelize,
		modelName: "DriverStanding",
		timestamps: true,
	});

	return DriverStanding;
};
