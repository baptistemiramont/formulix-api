const { Model } = require("sequelize");

module.exports = (sequelize, DataTypes) => {
	class TeamDetail extends Model {
		static associate(models) {
			this.belongsToMany(models.Driver, {
				through: models.Driver_Team_Detail,
				foreignKey: "teamDetailId",
			});
			this.belongsTo(models.Team, {
				foreignKey: "teamId"
			});
		}

		toJSON() {
			return {
				...this.get(),
				logo: `/assets/images/teams/${this.logoFilename}`,
				createdAt: undefined,
				updatedAt: undefined
			};
		}
	}

	TeamDetail.init({
		teamId: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			references: {
				model: "Team",
				key: "id"
			},
		},
		name: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		slug: {
			type: DataTypes.STRING,
			unique: true,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		logoFilename: {
			type: DataTypes.STRING,
			allowNull: false,
			validate: {
				notEmpty: true,
			},
		},
		yearOfStart: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: false,
			validate: {
				isInt: true,
				max: new Date().getFullYear(),
			},
		},
		yearOfEnd: {
			type: DataTypes.INTEGER.UNSIGNED,
			validate: {
				isInt: true,
				max: new Date().getFullYear(),
			},
		}
	}, {
		sequelize,
		modelName: "TeamDetail",
		timestamps: true,
	});

	return TeamDetail;
};