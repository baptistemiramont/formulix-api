// Converts the images of the assets to WebP, those of the API and those dropped by hand since, such as a new driver's cutout
// Usage: node scripts/convert-images.js
// Each PNG, JPEG or GIF gives way to a WebP of the same name, no wider than the images the API serves; data/portraits.json follows the photos
const fs = require("fs");
const path = require("path");
const { PHOTOS_FOLDER, readPortraits, writePortraits } = require("../utils/portraits.js");
const { toWebp } = require("../utils/webp.js");

const IMAGES_PATH = path.join(__dirname, "../assets/images");
const FOLDERS = ["drivers", `drivers/${PHOTOS_FOLDER}`, "teams"];
const CONVERTED_IMAGE = /\.(png|jpe?g|gif)$/i;

/**
 * Formats a size in megabytes
 * @param {number} bytes - The size in bytes
 * @returns {string} The size, e.g. "4.1 MB"
 */
function toMegabytes(bytes) {
	return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function main() {
	const portraits = readPortraits();
	let before = 0;
	let after = 0;
	let converted = 0;

	for (const folder of FOLDERS) {
		const folderPath = path.join(IMAGES_PATH, folder);

		for (const file of fs.readdirSync(folderPath).filter((name) => CONVERTED_IMAGE.test(name))) {
			const source = path.join(folderPath, file);
			const webp = await toWebp(source);

			before += fs.statSync(source).size;
			after += webp.length;
			// An image dropped by hand replaces the WebP of the same name
			fs.writeFileSync(path.join(folderPath, `${path.parse(file).name}.webp`), webp);
			fs.rmSync(source);
			converted++;
		}
	}

	// A photo keeps its credit under its new name
	for (const photo of Object.values(portraits.photos)) {
		photo.image = photo.image.replace(CONVERTED_IMAGE, ".webp");
	}

	writePortraits(portraits);
	console.log(`✅ ${converted} image(s) converted to WebP: ${toMegabytes(before)} → ${toMegabytes(after)}`);
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
