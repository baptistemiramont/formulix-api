const sharp = require("sharp");
const { IMAGES } = require("./constants.js");

// Only the scripts convert images: sharp is a development dependency, which the API never loads

/**
 * Converts an image to WebP, no wider than the images the API serves
 * @param {Buffer|string} input - The image, or its path
 * @returns {Promise<Buffer>} The WebP image, its transparency kept
 */
function toWebp(input) {
	return sharp(input)
		.resize({ width: IMAGES.WIDTH, withoutEnlargement: true })
		.webp({ quality: IMAGES.QUALITY, alphaQuality: IMAGES.ALPHA_QUALITY })
		.toBuffer();
}

module.exports = { toWebp };
