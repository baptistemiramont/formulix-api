// Takes the free photo leading the Wikipedia page of each driver of data/drivers.json without a Portrait yet, otherwise the one of their Wikidata item
// Usage: node scripts/fetch-portraits.js
// Writes each photo to assets/images/drivers/photos and its Photo credit to data/portraits.json, which the API reads
// With --reject slug…, turns these drivers' photos down: their files go to the rejected list, which later runs pass over
const fs = require("fs");
const path = require("path");
const drivers = require("../data/drivers.json");
const { WIKIPEDIA } = require("../utils/constants.js");
const { PORTRAITS_PATH, PHOTOS_FOLDER, readPortraits, toPhotoCredit, findWikidataImage } = require("../utils/portraits.js");

const DRIVERS_IMAGES_PATH = path.join(__dirname, "../assets/images/drivers");
const PHOTOS_PATH = path.join(DRIVERS_IMAGES_PATH, PHOTOS_FOLDER);

/**
 * Waits for the given duration
 * @param {number} ms - The duration in milliseconds
 * @returns {Promise<void>}
 */
function wait(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Queries the Wikipedia API, one request at a time
 * @param {object} params - The query parameters
 * @returns {Promise<object>} The query part of the answer
 */
async function query(params) {
	const url = `${WIKIPEDIA.API_URL}?${new URLSearchParams({ action: "query", format: "json", formatversion: "2", redirects: "1", ...params })}`;
	const response = await fetch(url, { headers: { "User-Agent": WIKIPEDIA.USER_AGENT } });

	if (!response.ok) {
		throw new Error(`Wikipedia answered ${response.status}`);
	}

	await wait(100);

	return (await response.json()).query ?? {};
}

/**
 * Names a file as page images name it: without its namespace, underscores for spaces
 * @param {string} title - The file's title, e.g. "File:Jim Clark in 1963 (cropped).JPG"
 * @returns {string} Its name, e.g. "Jim_Clark_in_1963_(cropped).JPG"
 */
function toFileName(title) {
	return title.replace(/^File:/, "").replaceAll(" ", "_");
}

/**
 * Follows the normalisations and redirects a query applied to the titles it was asked
 * @param {object} answer - The query part of the answer
 * @param {string} title - A title asked
 * @returns {string} The title of the page answered
 */
function resolveTitle({ normalized = [], redirects = [] }, title) {
	let resolved = title;

	for (const { from, to } of [...normalized, ...redirects]) {
		if (from === resolved) resolved = to;
	}

	return resolved;
}

/**
 * Finds the free image leading each driver's Wikipedia page, and the Wikidata item the page stands for
 * @param {object[]} candidates - The drivers, as data/drivers.json holds them
 * @returns {Promise<Map<string, { image?: string, item?: string }>>} The file name of each driver's image and their item's id, by slug
 */
async function fetchPages(candidates) {
	const pagesBySlug = new Map();

	for (let index = 0; index < candidates.length; index += WIKIPEDIA.BATCH_SIZE) {
		const batch = candidates.slice(index, index + WIKIPEDIA.BATCH_SIZE).map((driver) => ({
			...driver,
			title: decodeURIComponent(driver.wikipediaUrl.split("/wiki/")[1]).replaceAll("_", " ")
		}));
		const answer = await query({
			prop: "pageimages|pageprops",
			piprop: "name",
			pilicense: "free",
			ppprop: "wikibase_item",
			titles: batch.map(({ title }) => title).join("|")
		});
		const pages = new Map((answer.pages ?? []).map((page) => [page.title, page]));

		for (const { slug, title } of batch) {
			const page = pages.get(resolveTitle(answer, title));

			pagesBySlug.set(slug, { image: page?.pageimage, item: page?.pageprops?.wikibase_item });
		}
	}

	return pagesBySlug;
}

/**
 * Finds the image of each Wikidata item
 * @param {string[]} items - The items' ids, e.g. "Q1137"
 * @returns {Promise<Map<string, string>>} The file name of each item's image, by id, for those with one
 */
async function fetchWikidataImages(items) {
	const images = new Map();

	for (let index = 0; index < items.length; index += WIKIPEDIA.BATCH_SIZE) {
		const ids = items.slice(index, index + WIKIPEDIA.BATCH_SIZE).join("|");
		const response = await fetch(`${WIKIPEDIA.WIKIDATA_API_URL}?${new URLSearchParams({ action: "wbgetentities", format: "json", props: "claims", ids })}`, {
			headers: { "User-Agent": WIKIPEDIA.USER_AGENT }
		});

		if (!response.ok) {
			throw new Error(`Wikidata answered ${response.status}`);
		}

		for (const [id, entity] of Object.entries((await response.json()).entities ?? {})) {
			const image = findWikidataImage(entity.claims);

			if (image) images.set(id, image);
		}

		await wait(100);
	}

	return images;
}

/**
 * Fetches the address of a reduced copy of each file, its page and its licence
 * @param {string[]} files - The file names
 * @returns {Promise<Map<string, object>>} The image information of each file, by name
 */
async function fetchFileInfos(files) {
	const infos = new Map();

	for (let index = 0; index < files.length; index += WIKIPEDIA.BATCH_SIZE) {
		const answer = await query({
			prop: "imageinfo",
			iiprop: "url|extmetadata",
			iiurlwidth: String(WIKIPEDIA.PHOTO_WIDTH),
			iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist|Credit",
			titles: files.slice(index, index + WIKIPEDIA.BATCH_SIZE).map((file) => `File:${file}`).join("|")
		});

		for (const page of answer.pages ?? []) {
			if (page.imageinfo?.[0]) infos.set(toFileName(page.title), page.imageinfo[0]);
		}
	}

	return infos;
}

/**
 * Downloads a file
 * @param {string} url - The file's address
 * @param {string} target - Where to write it
 */
async function download(url, target) {
	const response = await fetch(url, { headers: { "User-Agent": WIKIPEDIA.USER_AGENT } });

	if (!response.ok) {
		throw new Error(`Wikimedia answered ${response.status} to ${url}`);
	}

	fs.writeFileSync(target, Buffer.from(await response.arrayBuffer()));
	await wait(100);
}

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
 * Turns down the photos of some drivers: their files go to the rejected list and leave the assets
 * @param {{ photos: object, rejected: string[] }} portraits - The portraits, changed in place
 * @param {string[]} slugs - The drivers whose photo does not show them
 */
function reject(portraits, slugs) {
	for (const slug of slugs) {
		const photo = portraits.photos[slug];

		if (!photo) {
			console.log(`⚠️  No photo for ${slug}`);
			continue;
		}

		portraits.rejected.push(toFileName(decodeURIComponent(photo.source.split("/wiki/")[1])));
		fs.rmSync(path.join(PHOTOS_PATH, photo.image), { force: true });
		delete portraits.photos[slug];
	}

	console.log(`✅ ${slugs.length} photo(s) turned down, ${portraits.rejected.length} file(s) in the rejected list`);
}

async function main() {
	const portraits = readPortraits();
	const rejectIndex = process.argv.indexOf("--reject");

	if (rejectIndex !== -1) {
		reject(portraits, process.argv.slice(rejectIndex + 1));
		writePortraits(portraits);
		return;
	}

	// A driver with a cutout keeps it, and one with a photo keeps the photo already reviewed
	const candidates = drivers.filter(({ slug, wikipediaUrl }) => {
		return wikipediaUrl && !portraits.photos[slug] && !fs.existsSync(path.join(DRIVERS_IMAGES_PATH, `${slug}.png`));
	});
	const rejected = new Set(portraits.rejected);
	const pages = await fetchPages(candidates);
	const wikidataImages = await fetchWikidataImages([...new Set([...pages.values()].map(({ item }) => item).filter(Boolean))]);
	// The images to try for each driver, their page's first, passing over the files turned down
	const choices = new Map(candidates.map(({ slug }) => {
		const { image, item } = pages.get(slug) ?? {};

		return [slug, [...new Set([image, wikidataImages.get(item)])].filter((file) => file && !rejected.has(file))];
	}).filter(([, files]) => files.length));
	const infos = await fetchFileInfos([...new Set([...choices.values()].flat())]);
	const otherLicenses = [];
	let taken = 0;

	fs.mkdirSync(PHOTOS_PATH, { recursive: true });

	for (const [slug, files] of choices) {
		const photo = files
			.map((file) => infos.get(file))
			.filter(Boolean)
			.map((info) => ({ info, credit: toPhotoCredit(info.extmetadata ?? {}, info.descriptionurl) }))
			.find(({ credit }) => credit);

		if (!photo) {
			const licenses = files.map((file) => infos.get(file)?.extmetadata?.LicenseShortName?.value ?? "no licence");

			otherLicenses.push(`${slug} (${licenses.join(", ")})`);
			continue;
		}

		const url = photo.info.thumburl ?? photo.info.url;
		const image = `${slug}${path.extname(new URL(url).pathname).toLowerCase()}`;

		await download(url, path.join(PHOTOS_PATH, image));
		portraits.photos[slug] = { image, ...photo.credit };
		taken++;
	}

	writePortraits(portraits);

	if (otherLicenses.length) console.log(`⚠️  Under a licence asking for more than a credit: ${otherLicenses.join(", ")}`);

	console.log(`✅ ${taken} photo(s) taken for ${candidates.length} driver(s) without a Portrait; ${candidates.length - choices.size} without a free image on their page nor on Wikidata`);
}

main().catch((error) => {
	console.error(`❌ ${error.message}`);
	process.exit(1);
});
