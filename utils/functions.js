const { RESOURCES_PATH } = require("./constants.js");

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

module.exports = {
	formatDriverAvatar,
	formatTeamLogo
};