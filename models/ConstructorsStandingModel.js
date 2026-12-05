const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class ConstructorsStanding extends Model {
		static associate(models) {
			this.belongsTo(models.Team, {
				foreignKey: "teamId"
			});
		}
	}

	ConstructorsStanding.init({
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
		// True for the leader of a running season whose lead the Points at stake no longer cover: the title is theirs already
		isClinched: {
			type: DataTypes.BOOLEAN,
			allowNull: false,
			defaultValue: false,
		},
	}, {
		sequelize,
		modelName: "ConstructorsStanding",
		timestamps: true,
	});

	return ConstructorsStanding;
};
