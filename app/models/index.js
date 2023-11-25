const { Driver_Team } = require("./DriverTeamModel.js");
const { Driver } = require("./DriverModel.js");
const { Team } = require("./TeamModel.js");


Team.belongsToMany(Driver, {
	through: Driver_Team,
	foreignKey: "teamId"
});

Driver.belongsToMany(Team, {
	through: Driver_Team,
	foreignKey: "driverId"
});

module.exports = { Driver, Team, Driver_Team };