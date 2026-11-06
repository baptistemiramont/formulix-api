const { Model } = require("sequelize");

// A team's Constructors' standing as it stood after a Round
module.exports = (sequelize, DataTypes) => {
	class RoundStanding extends Model {
		static associate(models) {
			this.belongsTo(models.Team, {
				foreignKey: "teamId"
			});
		}
	}

	RoundStanding.init({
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
		modelName: "RoundStanding",
		timestamps: true,
	});

	return RoundStanding;
};
