const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const sharp = require("sharp");
const { toWebp } = require("./webp.js");

/**
 * Draws a plain image, half transparent like the edges of a cutout
 * @param {number} width - Its width
 * @param {number} height - Its height
 * @returns {Promise<Buffer>} The image, in PNG
 */
function drawPng(width, height) {
	return sharp({ create: { width, height, channels: 4, background: { r: 225, g: 6, b: 0, alpha: 0.5 } } }).png().toBuffer();
}

describe("toWebp", () => {
	it("brings an image down to the width the API serves, in WebP", async () => {
		const { format, width, height } = await sharp(await toWebp(await drawPng(800, 800))).metadata();

		assert.deepEqual({ format, width, height }, { format: "webp", width: 440, height: 440 });
	});

	it("keeps the transparency of a cutout", async () => {
		assert.equal((await sharp(await toWebp(await drawPng(440, 440))).metadata()).hasAlpha, true);
	});

	it("does not enlarge a smaller image", async () => {
		assert.equal((await sharp(await toWebp(await drawPng(200, 120))).metadata()).width, 200);
	});
});
