const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class DriverTeamDetail extends Model { }

	DriverTeamDetail.init({
		driverId: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			references: {
				model: "Driver",
				key: "id"
			}
		},
		teamDetailId: {
			type: DataTypes.INTEGER.UNSIGNED,
			primaryKey: true,
			references: {
				model: "TeamDetail",
				key: "id"
			}
		}
	}, {
		sequelize,
		modelName: "DriverTeamDetail",
		// The table holds the pairs only, without timestamps
		timestamps: false
	});

	return DriverTeamDetail;
};