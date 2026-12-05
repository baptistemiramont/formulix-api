const fs = require("fs");

/**
 * Lays a snapshot out as the refreshes write it, to keep the file readable and its commits small
 * Each item takes a line of its own, or, when it carries a list, a line per field and then a line per entry of its list
 * @param {object[]} items - The items, each with the list last when it carries one
 * @param {string} [listKey] - The key of the list each item carries, e.g. "standings"
 * @returns {string} The file's content
 */
function formatSnapshot(items, listKey) {
	const lines = items.map((item) => {
		if (!listKey) return `\t${JSON.stringify(item)}`;

		const { [listKey]: entries, ...fields } = item;
		const fieldLines = Object.entries(fields).map(([key, value]) => `\t\t${JSON.stringify(key)}: ${JSON.stringify(value)},`);
		const entryLines = entries.map((entry) => `\t\t\t${JSON.stringify(entry)}`).join(",\n");

		return `\t{\n${fieldLines.join("\n")}\n\t\t${JSON.stringify(listKey)}: [${entries.length ? `\n${entryLines}\n\t\t` : ""}]\n\t}`;
	});

	return `[\n${lines.join(",\n")}\n]\n`;
}

/**
 * Reads a snapshot, empty before the first one is written
 * @param {string} snapshotPath - The snapshot's path
 * @returns {object[]} The items
 */
function readSnapshot(snapshotPath) {
	return fs.existsSync(snapshotPath) ? JSON.parse(fs.readFileSync(snapshotPath, "utf8")) : [];
}

/**
 * Writes a snapshot as formatSnapshot lays it out
 * @param {string} snapshotPath - The snapshot's path
 * @param {object[]} items - The items, each with the list last when it carries one
 * @param {string} [listKey] - The key of the list each item carries, e.g. "standings"
 */
function writeSnapshot(snapshotPath, items, listKey) {
	fs.writeFileSync(snapshotPath, formatSnapshot(items, listKey));
}

module.exports = { formatSnapshot, readSnapshot, writeSnapshot };
