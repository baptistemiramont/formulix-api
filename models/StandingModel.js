const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class Standing extends Model {
		static associate(models) {
			this.belongsTo(models.Team, {
				foreignKey: "teamId"
			});
		}
	}

	Standing.init({
		teamId: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			references: {
				model: "Team",
				key: "id"
			},
		},
		season: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
		},
		// Null when unclassified: excluded, or without a point in the seasons that left such teams unranked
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
	}, {
		sequelize,
		modelName: "Standing",
		timestamps: true,
	});

	return Standing;
};
