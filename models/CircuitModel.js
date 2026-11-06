const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class Circuit extends Model {
		static associate(models) {
			this.hasMany(models.GrandPrix, {
				foreignKey: "circuitId",
				as: "grandsPrix"
			});
		}

		toJSON() {
			return {
				...this.get(),
				createdAt: undefined,
				updatedAt: undefined
			};
		}
	}

	Circuit.init({
		slug: {
			type: DataTypes.STRING,
			unique: true,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		name: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		locality: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		country: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		countryCode: {
			type: DataTypes.STRING(2),
			allowNull: true,
		},
		// In degrees, where the map places the circuit
		latitude: {
			type: DataTypes.DOUBLE,
			allowNull: true,
		},
		longitude: {
			type: DataTypes.DOUBLE,
			allowNull: true,
		},
		isActive: {
			type: DataTypes.BOOLEAN,
			defaultValue: false,
			allowNull: false,
		},
	}, {
		sequelize,
		modelName: "Circuit",
		timestamps: true,
	});

	return Circuit;
};
