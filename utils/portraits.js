const fs = require("fs");
const path = require("path");

const PORTRAITS_PATH = path.join(__dirname, "../data/portraits.json");

// The photos sit apart from the cutouts, which a driver's slug names alone
const PHOTOS_FOLDER = "photos";

// Free licences asking no more than the Photo credit, such as "CC BY-SA 2.0 de", "FAL" (the Free Art License) or "Public domain"
const ACCEPTED_LICENSE = /^(Public domain|Copyrighted free use|CC0( 1\.0)?|CC BY(-SA)? \d\.\d( [a-z]{2})?|FAL|Attribution)$/i;

/**
 * Reads data/portraits.json: the photos taken, by driver slug, and the files turned down
 * @returns {{ photos: object, rejected: string[] }} The portraits, empty when the file does not exist yet
 */
function readPortraits() {
	return fs.existsSync(PORTRAITS_PATH) ? JSON.parse(fs.readFileSync(PORTRAITS_PATH, "utf8")) : { photos: {}, rejected: [] };
}

const { photos: PHOTOS } = readPortraits();

/**
 * Writes data/portraits.json, one photo or rejected file per line to keep the file readable
 * @param {{ photos: object, rejected: string[] }} portraits - The photos taken, by driver slug, and the files turned down
 */
function writePortraits({ photos, rejected }) {
	const photoLines = Object.keys(photos).sort().map((slug) => `\t\t${JSON.stringify(slug)}: ${JSON.stringify(photos[slug])}`);
	const rejectedLines = [...new Set(rejected)].sort().map((file) => `\t\t${JSON.stringify(file)}`);

	fs.writeFileSync(PORTRAITS_PATH, `{\n\t"photos": {${photoLines.length ? `\n${photoLines.join(",\n")}\n\t` : ""}},\n\t"rejected": [${rejectedLines.length ? `\n${rejectedLines.join(",\n")}\n\t` : ""}]\n}\n`);
}

/**
 * Turns the metadata Wikimedia gives about a file into its Photo credit
 * @param {object} metadata - The file's extmetadata, each field as { value }
 * @param {string} source - The address of the file's page
 * @returns {{ author: string|null, license: string, licenseUrl: string|null, source: string }|null} The Photo credit, or null under a licence asking for more than a credit
 */
function toPhotoCredit(metadata, source) {
	const license = metadata.LicenseShortName?.value?.trim();

	if (!license || !ACCEPTED_LICENSE.test(license)) return null;

	const author = toPlainText(metadata.Artist?.value) || toPlainText(metadata.Credit?.value) || null;

	return { author, license, licenseUrl: metadata.LicenseUrl?.value || null, source };
}

/**
 * Turns a metadata field, often HTML linking to a user page, into plain text
 * A licence template some authors carry along, laid out as a table, is left out
 * @param {string} [html] - The field's value
 * @returns {string} Its text, on a single line
 */
function toPlainText(html = "") {
	return html
		.split(/<table/i)[0]
		.replace(/<[^>]*>/g, " ")
		.replace(/&amp;/g, "&").replace(/&quot;/g, "\"").replace(/&#0?39;/g, "'").replace(/&nbsp;/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Names the image of a Wikidata item, as page images name files: its preferred one, otherwise its first
 * @param {object} [claims] - The item's claims, as Wikidata gives them
 * @returns {string|null} The file name, underscores for spaces, or null for an item without an image
 */
function findWikidataImage(claims = {}) {
	const images = (claims.P18 ?? []).filter(({ rank }) => rank !== "deprecated");
	const image = images.find(({ rank }) => rank === "preferred") ?? images[0];
	const file = image?.mainsnak?.datavalue?.value;

	return file ? file.replaceAll(" ", "_") : null;
}

/**
 * Names the photo a driver's Portrait shows, when Formulix took one for them
 * @param {string} slug - The driver's slug
 * @param {object} [photos] - The photos taken, by driver slug, from data/portraits.json
 * @returns {string|null} The photo's path within the drivers' images, e.g. "photos/ayrton-senna.jpg"
 */
function findPhoto(slug, photos = PHOTOS) {
	const photo = photos[slug];

	return photo ? `${PHOTOS_FOLDER}/${photo.image}` : null;
}

/**
 * Finds the Photo credit of the Portrait a driver shows
 * @param {string} avatar - The image the driver shows, as the database holds it
 * @param {object} [photos] - The photos taken, by driver slug, from data/portraits.json
 * @returns {{ author: string|null, license: string, licenseUrl: string|null, source: string }|null} The Photo credit, null for a cutout or the silhouette
 */
function findAvatarCredit(avatar, photos = PHOTOS) {
	if (!avatar?.startsWith(`${PHOTOS_FOLDER}/`)) return null;

	const slug = path.parse(avatar).name;
	const { author, license, licenseUrl, source } = photos[slug] ?? {};

	return license ? { author, license, licenseUrl, source } : null;
}

module.exports = {
	PORTRAITS_PATH,
	PHOTOS_FOLDER,
	readPortraits,
	writePortraits,
	toPhotoCredit,
	findWikidataImage,
	findPhoto,
	findAvatarCredit
};
