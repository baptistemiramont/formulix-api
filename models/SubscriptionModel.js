const { Model } = require("sequelize");
const { REMINDERS } = require("../utils/constants.js");

module.exports = (sequelize, DataTypes) => {
	class Subscription extends Model {}

	Subscription.init({
		endpoint: {
			type: DataTypes.STRING(REMINDERS.ENDPOINT_MAX_LENGTH),
			allowNull: false,
			unique: true,
		},
		p256dh: {
			type: DataTypes.STRING,
			allowNull: false,
		},
		auth: {
			type: DataTypes.STRING,
			allowNull: false,
		},
		timeZone: {
			type: DataTypes.STRING(64),
			allowNull: false,
		},
		// The Grand Prix last reminded of, so that each one is reminded once: null until the first Reminder
		remindedSeason: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
		remindedRound: {
			type: DataTypes.INTEGER.UNSIGNED,
			allowNull: true,
		},
	}, {
		sequelize,
		modelName: "Subscription",
		timestamps: true,
	});

	return Subscription;
};
