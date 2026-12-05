const { Driver, Team, TeamDetail } = require("../models/index.js");
const { CACHE } = require("../utils/constants.js");
const { collectAnswers, listKeptImages } = require("../utils/offline.js");
const { findCircuit, listCircuits } = require("../services/circuits.js");
const { findDriver, listDrivers } = require("../services/drivers.js");
const { findRecords } = require("../services/records.js");
const { findConstructorsChampionship, findDriversChampionship } = require("../services/standings.js");
const { findTeam, listTeams } = require("../services/teams.js");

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
		Driver.findAll({ attributes: ["avatar"], raw: true }),
		Team.findAll({ attributes: ["logo"], raw: true }),
		TeamDetail.findAll({ attributes: ["logo"], raw: true })
	]);
	const images = listKeptImages(drivers.map(({ avatar }) => avatar), [...teams, ...teamNames].map(({ logo }) => logo));

	return JSON.stringify({ message: "ok", data: { answers, images } });
}

/**
 * Forgets the Offline copy built so far: the next request builds it anew, from the data a refresh just changed
 */
function forgetOfflineCopy() {
	offlineCopy = null;
}

const OfflineController = {
	async getOfflineCopy(req, res, next) {
		try {
			if (!offlineCopy) {
				// Shared by the requests that come while it is built; forgotten should the build fail, for the next one to try again
				offlineCopy = buildOfflineCopy().catch((error) => {
					forgetOfflineCopy();
					throw error;
				});
			}

			return res.status(200).set("Cache-Control", CACHE.REFERENCE_DATA).type("json").send(await offlineCopy);
		} catch (error) {
			return next(error);
		}
	}
};

module.exports = { OfflineController, forgetOfflineCopy };
