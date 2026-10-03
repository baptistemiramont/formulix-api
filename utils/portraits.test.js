const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { toPhotoCredit, findWikidataImage, findPhoto, findAvatarCredit } = require("./portraits.js");

const SOURCE = "https://commons.wikimedia.org/wiki/File:Jim_Clark_in_1963_(cropped).JPG";

const PHOTOS = {
	"jim-clark": { image: "jim-clark.webp", author: "Joop van Bilsen / Anefo", license: "CC0", licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", source: SOURCE }
};

/**
 * Builds a file's metadata as Wikimedia gives it
 * @param {object} fields - The fields, each as its plain value
 * @returns {object} The metadata, each field as { value }
 */
function metadata(fields) {
	return Object.fromEntries(Object.entries(fields).map(([field, value]) => [field, { value }]));
}

describe("toPhotoCredit", () => {
	it("credits the author of a photo under a free licence", () => {
		const credit = toPhotoCredit(metadata({
			LicenseShortName: "CC BY-SA 2.0 de",
			LicenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/de/deed.en",
			Artist: "<a href=\"//commons.wikimedia.org/wiki/User:Lothar_Spurzem\" title=\"User:Lothar Spurzem\">Lothar Spurzem</a>"
		}), SOURCE);

		assert.deepEqual(credit, { author: "Lothar Spurzem", license: "CC BY-SA 2.0 de", licenseUrl: "https://creativecommons.org/licenses/by-sa/2.0/de/deed.en", source: SOURCE });
	});

	it("takes a public domain photo, without an author when none is known", () => {
		assert.deepEqual(toPhotoCredit(metadata({ LicenseShortName: "Public domain" }), SOURCE), { author: null, license: "Public domain", licenseUrl: null, source: SOURCE });
	});

	it("leaves out the licence template an author carries along", () => {
		const artist = "<p>ARCHIVES PROPRIÉTÉ DE HENRI CHEMIN\n</p>\n<table class=\"layouttemplate licensetpl\"><tr><td>The copyright holder of this work allows anyone to use it for any purpose</td></tr></table>";

		assert.equal(toPhotoCredit(metadata({ LicenseShortName: "Copyrighted free use", Artist: artist }), SOURCE).author, "ARCHIVES PROPRIÉTÉ DE HENRI CHEMIN");
	});

	it("falls back on the credit line when the author is missing", () => {
		assert.equal(toPhotoCredit(metadata({ LicenseShortName: "CC0", Credit: "Nationaal Archief" }), SOURCE).author, "Nationaal Archief");
	});

	it("takes the other free licences asking no more than a credit", () => {
		for (const license of ["FAL", "Attribution", "Copyrighted free use"]) {
			assert.equal(toPhotoCredit(metadata({ LicenseShortName: license }), SOURCE)?.license, license);
		}
	});

	it("turns down a licence asking for more than a credit", () => {
		assert.equal(toPhotoCredit(metadata({ LicenseShortName: "GFDL" }), SOURCE), null);
		assert.equal(toPhotoCredit(metadata({ LicenseShortName: "CC BY-NC 2.0" }), SOURCE), null);
		assert.equal(toPhotoCredit(metadata({}), SOURCE), null);
	});
});

describe("findWikidataImage", () => {
	/**
	 * Builds an image claim as Wikidata gives it
	 * @param {string} file - The file name
	 * @param {string} rank - The claim's rank
	 * @returns {object} The claim
	 */
	function image(file, rank = "normal") {
		return { rank, mainsnak: { datavalue: { value: file } } };
	}

	it("names the image as page images do, underscores for spaces", () => {
		assert.equal(findWikidataImage({ P18: [image("Yves Giraud-Cabantous in 1930.jpg")] }), "Yves_Giraud-Cabantous_in_1930.jpg");
	});

	it("prefers the image ranked first, and passes over a deprecated one", () => {
		assert.equal(findWikidataImage({ P18: [image("Car.jpg"), image("Portrait.jpg", "preferred")] }), "Portrait.jpg");
		assert.equal(findWikidataImage({ P18: [image("Old.jpg", "deprecated"), image("New.jpg")] }), "New.jpg");
	});

	it("finds none for an item without an image", () => {
		assert.equal(findWikidataImage({}), null);
		assert.equal(findWikidataImage(undefined), null);
	});
});

describe("findPhoto", () => {
	it("names the photo taken for a driver, in its own folder", () => {
		assert.equal(findPhoto("jim-clark", PHOTOS), "photos/jim-clark.webp");
	});

	it("finds none for a driver without a photo", () => {
		assert.equal(findPhoto("ayrton-senna", PHOTOS), null);
	});
});

describe("findAvatarCredit", () => {
	it("credits the photo a driver shows", () => {
		assert.deepEqual(findAvatarCredit("photos/jim-clark.webp", PHOTOS), {
			author: "Joop van Bilsen / Anefo",
			license: "CC0",
			licenseUrl: "http://creativecommons.org/publicdomain/zero/1.0/deed.en",
			source: SOURCE
		});
	});

	it("credits nothing for a cutout or the silhouette", () => {
		assert.equal(findAvatarCredit("lewis-hamilton.webp", PHOTOS), null);
		assert.equal(findAvatarCredit("default-driver-avatar.webp", PHOTOS), null);
	});
});
