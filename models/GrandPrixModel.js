const { Model } = require("sequelize");
const { TABLE_NAMES } = require("../utils/constants.js");

module.exports = (sequelize, DataTypes) => {
	class GrandPrix extends Model {
		static associate(models) {
			this.belongsTo(models.Circuit, {
				foreignKey: "circuitId"
			});
			this.hasMany(models.GrandPrixWinner, {
				foreignKey: "grandPrixId",
				as: "winners"
			});
		}
	}

	GrandPrix.init({
		circuitId: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			references: {
				model: "Circuit",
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
		name: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		poleJolpicaId: {
			type: DataTypes.STRING,
			allowNull: true,
		},
		poleName: {
			type: DataTypes.STRING,
			allowNull: true,
		},
		poleSlug: {
			type: DataTypes.STRING,
			allowNull: true,
		},
		// The team of the car first on the grid, its slug null when Formulix does not follow it
		poleTeamName: {
			type: DataTypes.STRING,
			allowNull: true,
		},
		poleTeamSlug: {
			type: DataTypes.STRING,
			allowNull: true,
		},
	}, {
		sequelize,
		modelName: "GrandPrix",
		// "Grand Prix" takes its plural on "Grand", which Sequelize cannot guess
		tableName: TABLE_NAMES.GRANDS_PRIX,
		timestamps: true,
	});

	return GrandPrix;
};
