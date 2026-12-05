const { Driver, Team, TeamName } = require("../models/index.js");
const { collectAnswers, listKeptImages } = require("../utils/offline.js");
const { findCircuit, listCircuits } = require("./circuits.js");
const { findDriver, listDrivers } = require("./drivers.js");
const { findRecords } = require("./records.js");
const { findConstructorsChampionship, findDriversChampionship } = require("./standings.js");
const { findTeam, listTeams } = require("./teams.js");

// Built at the first request, then kept until a refresh changes the data or the API restarts: the body, ready to send
let offlineCopy = null;

/**
 * Builds the body of the Offline copy's answer: the answers of the routes the app shows its pages from, and the images it keeps
 * @returns {Promise<string>} The body, in JSON
 */
async function buildOfflineCopy() {
	const answers = await collectAnswers({
		listDrivers,
		listTeams,
		listCircuits,
		findDriver,
		findTeam,
		findCircuit,
		findDriversChampionship,
		findConstructorsChampionship,
		findRecords
	});
	const [drivers, teams, teamNames] = await Promise.all([
		Driver.findAll({ attributes: ["portrait"], raw: true }),
		Team.findAll({ attributes: ["logo"], raw: true }),
		TeamName.findAll({ attributes: ["logo"], raw: true })
	]);
	const images = listKeptImages(drivers.map(({ portrait }) => portrait), [...teams, ...teamNames].map(({ logo }) => logo));

	return JSON.stringify({ message: "ok", data: { answers, images } });
}

/**
 * Forgets the Offline copy built so far: the next request builds it anew, from the data a refresh just changed
 */
function forgetOfflineCopy() {
	offlineCopy = null;
}

/**
 * Gives the Offline copy, built at the first request and kept until it is forgotten
 * @returns {Promise<string>} The body of its answer, in JSON
 */
function getOfflineCopy() {
	if (!offlineCopy) {
		// Shared by the requests that come while it is built; forgotten should the build fail, for the next one to try again
		offlineCopy = buildOfflineCopy().catch((error) => {
			forgetOfflineCopy();
			throw error;
		});
	}

	return offlineCopy;
}

module.exports = { getOfflineCopy, forgetOfflineCopy };
