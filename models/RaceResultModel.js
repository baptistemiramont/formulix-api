const { Model } = require("sequelize");

// A driver's Race result at a Grand Prix: their best place when they shared cars, with the points of all of them
module.exports = (sequelize, DataTypes) => {
	class RaceResult extends Model {
		static associate(models) {
			this.belongsTo(models.Driver, {
				foreignKey: "driverId"
			});
		}
	}

	RaceResult.init({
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
		// As race results classify it: a place ("1"), retired ("R"), disqualified ("D"), not classified ("N")...
		result: {
			type: DataTypes.STRING(3),
			allowNull: false,
		},
		points: {
			type: DataTypes.FLOAT,
			allowNull: false,
		},
		// The place on the starting grid, 0 for a start from the pit lane
		grid: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
		// The team of the car, its slug null when Formulix does not follow it
		teamName: {
			type: DataTypes.STRING,
			allowNull: false,
		},
		teamSlug: {
			type: DataTypes.STRING,
			allowNull: true,
		},
	}, {
		sequelize,
		modelName: "RaceResult",
		timestamps: true,
	});

	return RaceResult;
};
