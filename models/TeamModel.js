const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class Team extends Model {
		static associate(models) {
			this.belongsToMany(models.Driver, {
				through: models.Driver_Team,
				foreignKey: "teamId",
			});
		}

		toJSON() {
			return {
				...this.get(),
				favicon: `${process.env.API_URL}/assets/images/logos/${this.favicon}`,
				createdAt: undefined,
				updatedAt: undefined
			};
		}
	}

	Team.init({
		name: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		fullName: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		slug: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		worldChampionships: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
		firstTeamEntry: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				min: 0
			},
		},
		favicon: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		color: {
			type: DataTypes.STRING(6),
			allowNull: false,
			validate: {
				is: {
					args: /^[A-Fa-f0-9]{6}$/,
				},
				notEmpty: true,
			},
		},
	}, {
		sequelize,
		modelName: "Team",
		timestamps: true,
	});

	return Team;
};