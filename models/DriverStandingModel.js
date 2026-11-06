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
		// True for the leader of a running season whose lead the Points at stake no longer cover: the title is theirs already
		isClinched: {
			type: DataTypes.BOOLEAN,
			allowNull: false,
			defaultValue: false,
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
