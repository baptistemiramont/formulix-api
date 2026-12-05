const fs = require("fs");
const path = require("path");
const { RESOURCES_PATH, DEFAULT_IMAGES } = require("./constants.js");
const { findPhoto, findPhotoCredit } = require("./portraits.js");

const IMAGES_PATH = path.join(__dirname, "../assets/images");

/**
 * Formats the image of a driver's Portrait into a complete URL
 * @param {string} portrait - The image's path within the drivers' images
 * @returns {string} The complete URL to the image
 */
function formatPortrait(portrait) {
	return `${process.env.API_URL}${RESOURCES_PATH.DRIVERS_ASSETS}/${portrait}`;
}

/**
 * Gives a driver's Portrait as the app reads it, under the field names of its contract
 * @param {string} portrait - The image of the driver's Portrait, as the database holds it
 * @returns {{ avatar: string, avatarCredit: object|null }} The complete URL to the image and its Photo credit, null for a cutout or the silhouette
 */
function describePortrait(portrait) {
	return { avatar: formatPortrait(portrait), avatarCredit: findPhotoCredit(portrait) };
}

/**
 * Formats a team logo filename into a complete URL
 * @param {string} logo - The logo filename
 * @returns {string} The complete URL to the team logo image
 */
function formatTeamLogo(logo) {
	return `${process.env.API_URL}${RESOURCES_PATH.TEAMS_ASSETS}/${logo}`;
}

// The format the images are served in, then the one an image dropped by hand may still come in, before its conversion
const IMAGE_EXTENSIONS = [".webp", ".png"];

/**
 * Names the image of a driver or of a team's name, the default one when the assets hold none for it
 * @param {string} folder - The images folder, "drivers" or "teams"
 * @param {string} slug - The slug the image is named after
 * @returns {string} The image filename
 */
function findImage(folder, slug) {
	const image = IMAGE_EXTENSIONS.map((extension) => `${slug}${extension}`).find((name) => fs.existsSync(path.join(IMAGES_PATH, folder, name)));

	return image ?? DEFAULT_IMAGES[folder];
}

/**
 * Names the image of a driver's Portrait: their cutout, otherwise the photo taken from Wikipedia, otherwise the default silhouette
 * @param {string} slug - The driver's slug
 * @returns {string} The image's path within the drivers' images
 */
function findPortrait(slug) {
	const cutout = findImage("drivers", slug);
	const photo = findPhoto(slug);

	if (cutout !== DEFAULT_IMAGES.drivers || !photo) return cutout;

	return fs.existsSync(path.join(IMAGES_PATH, "drivers", photo)) ? photo : cutout;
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
	formatPortrait,
	describePortrait,
	formatTeamLogo,
	findPortrait,
	findTeamLogo
};
