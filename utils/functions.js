const fs = require("fs");
const path = require("path");
const { RESOURCES_PATH, DEFAULT_IMAGES } = require("./constants.js");

const IMAGES_PATH = path.join(__dirname, "../assets/images");

/**
 * Formats a driver avatar filename into a complete URL
 * @param {string} avatar - The avatar filename
 * @returns {string} The complete URL to the avatar image
 */
function formatDriverAvatar(avatar) {
	return `${process.env.API_URL}${RESOURCES_PATH.DRIVERS_ASSETS}/${avatar}`;
}

/**
 * Formats a team logo filename into a complete URL
 * @param {string} logo - The logo filename
 * @returns {string} The complete URL to the team logo image
 */
function formatTeamLogo(logo) {
	return `${process.env.API_URL}${RESOURCES_PATH.TEAMS_ASSETS}/${logo}`;
}

/**
 * Names the image of a driver or of a team's name, the default one when the assets hold none for it
 * @param {string} folder - The images folder, "drivers" or "teams"
 * @param {string} slug - The slug the image is named after
 * @returns {string} The image filename
 */
function findImage(folder, slug) {
	const image = `${slug}.png`;

	return fs.existsSync(path.join(IMAGES_PATH, folder, image)) ? image : DEFAULT_IMAGES[folder];
}

/**
 * Names a driver's avatar, the default silhouette for a driver without a photo
 * @param {string} slug - The driver's slug
 * @returns {string} The avatar filename
 */
function findDriverAvatar(slug) {
	return findImage("drivers", slug);
}

/**
 * Names the logo of a team or of one of its names, the default one without a logo
 * @param {string} slug - The slug of the team or of its name
 * @returns {string} The logo filename
 */
function findTeamLogo(slug) {
	return findImage("teams", slug);
}

module.exports = {
	formatDriverAvatar,
	formatTeamLogo,
	findDriverAvatar,
	findTeamLogo
};
