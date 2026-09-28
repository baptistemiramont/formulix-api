const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class GrandPrixWinner extends Model {
		static associate(models) {
			this.belongsTo(models.GrandPrix, {
				foreignKey: "grandPrixId"
			});
		}
	}

	GrandPrixWinner.init({
		grandPrixId: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			references: {
				model: "GrandPrix",
				key: "id"
			},
		},
		driverJolpicaId: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		driverName: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		driverSlug: {
			type: DataTypes.STRING,
			allowNull: true,
		},
		teamName: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		teamSlug: {
			type: DataTypes.STRING,
			allowNull: true,
		},
	}, {
		sequelize,
		modelName: "GrandPrixWinner",
		timestamps: true,
	});

	return GrandPrixWinner;
};
