const TABLE_NAMES = {
	TEAMS: "Teams",
	TEAM_DETAILS: "TeamDetails",
	DRIVERS: "Drivers",
	DRIVER_TEAM_DETAILS: "DriverTeamDetails",
	CIRCUITS: "Circuits",
	GRANDS_PRIX: "GrandsPrix",
	GRAND_PRIX_WINNERS: "GrandPrixWinners",
	STANDINGS: "Standings",
	DRIVER_STANDINGS: "DriverStandings"
};

const RESOURCES_PATH = {
	ENDPOINTS_ROOT: "/api/v1",
	TEAMS_ASSETS: "/assets/images/teams",
	DRIVERS_ASSETS: "/assets/images/drivers"
};

const JOLPICA = {
	API_URL: "https://api.jolpi.ca/ergast/f1",
	PAGE_SIZE: 100,
	// Jolpica documents 4 requests per second and 500 per hour, but throttles long bursts sooner (429 and Retry-After)
	MIN_DELAY_MS: 350,
	MAX_ATTEMPTS: 5
};

// The circuits refresh sends every Grand Prix at once, beyond the 100kb body parsers accept by default
const ADMIN_BODY_LIMIT = "1mb";

module.exports = { TABLE_NAMES, RESOURCES_PATH, JOLPICA, ADMIN_BODY_LIMIT };