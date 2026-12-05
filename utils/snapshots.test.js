const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { formatSnapshot } = require("./snapshots.js");

const DATA_PATH = path.join(__dirname, "../data");

describe("formatSnapshot", () => {
	// Each snapshot as a refresh writes it, and the list each of its items carries
	const snapshots = {
		"drivers.json": undefined,
		"driver-standings.json": "standings",
		"race-results.json": "results",
		"circuits.json": "grandsPrix",
		"constructors-standings.json": "standings",
		"driver-round-standings.json": "standings",
		"constructors-round-standings.json": "standings"
	};

	for (const [file, listKey] of Object.entries(snapshots)) {
		it(`writes data/${file} back byte for byte`, () => {
			const text = fs.readFileSync(path.join(DATA_PATH, file), "utf8");

			assert.equal(formatSnapshot(JSON.parse(text), listKey), text);
		});
	}

	it("writes an item on a single line without a list to lay out", () => {
		assert.equal(formatSnapshot([{ slug: "a", podiums: 1 }, { slug: "b", podiums: 0 }]), "[\n\t{\"slug\":\"a\",\"podiums\":1},\n\t{\"slug\":\"b\",\"podiums\":0}\n]\n");
	});

	it("writes an item's fields one per line, then its list one entry per line, an empty one on the same line", () => {
		const items = [{ slug: "mercedes", standings: [{ season: 2025, position: 2 }, { season: 2026, position: 1 }] }, { slug: "cadillac", standings: [] }];

		assert.equal(formatSnapshot(items, "standings"), [
			"[",
			"\t{",
			"\t\t\"slug\": \"mercedes\",",
			"\t\t\"standings\": [",
			"\t\t\t{\"season\":2025,\"position\":2},",
			"\t\t\t{\"season\":2026,\"position\":1}",
			"\t\t]",
			"\t},",
			"\t{",
			"\t\t\"slug\": \"cadillac\",",
			"\t\t\"standings\": []",
			"\t}",
			"]",
			""
		].join("\n"));
	});
});
