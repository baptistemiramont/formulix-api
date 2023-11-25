const { DriverTeam } = require("./DriverTeamModel.js");
const { Driver } = require("./DriverModel.js");
const { Team } = require("./TeamModel.js");

Driver.belongsTo(Team, {
	foreignKey: "currentTeamId",
	as: "currentTeam"
});

Team.hasMany(Driver, {
	foreignKey: "currentTeamId",
	as: "currentDrivers"
});

Team.belongsToMany(Driver, {
	through: DriverTeam,
	foreignKey: "teamId",
	otherKey: "driverId",
	as: "allDrivers"
});

Driver.belongsToMany(Team, {
	through: DriverTeam,
	foreignKey: "driverId",
	otherKey: "teamId",
	as: "teams"
});

module.exports = { Driver, Team, DriverTeam };