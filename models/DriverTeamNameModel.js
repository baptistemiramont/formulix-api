const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class DriverTeamName extends Model { }

	DriverTeamName.init({
		driverId: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			references: {
				model: "Driver",
				key: "id"
			}
		},
		teamNameId: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			references: {
				model: "TeamName",
				key: "id"
			}
		}
	}, {
		sequelize,
		modelName: "DriverTeamName",
		// The table holds the pairs only, without timestamps
		timestamps: false
	});

	return DriverTeamName;
};