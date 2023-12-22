const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class Driver_Team extends Model { }

	Driver_Team.init({
		driverId: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			references: { model: "Driver", key: "id" },
		},
		teamId: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			references: { model: "Team", key: "id" },
		},
		isActive: {
			type: DataTypes.BOOLEAN,
			allowNull: false,
			defaultValue: false
		}
	}, {
		sequelize,
		modelName: "Driver_Team",
		timestamps: false,
	});

	return Driver_Team;
};