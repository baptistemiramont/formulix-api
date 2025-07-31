const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class Driver_Team_Detail extends Model { }

	Driver_Team_Detail.init({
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
		modelName: "Driver_Team_Detail"
	});

	return Driver_Team_Detail;
};