const { TeamDriver } = require("./TeamDriverModel.js");
const { Driver } = require("./DriverModel.js");
const { Team } = require("./TeamModel.js");

Driver.belongsTo(Team, {
	foreignKey: "currentTeamId",
	as: "currentTeam"
});

Team.belongsToMany(Driver, {
	through: TeamDriver,
	foreignKey: "teamId",
	otherKey: "driverId",
	as: "drivers"
});

Driver.belongsToMany(Team, {
	through: TeamDriver,
	foreignKey: "driverId",
	otherKey: "teamId",
	as: "teams"
});