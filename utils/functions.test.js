const { describe, it, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const path = require("path");
const { findDriverAvatar, findTeamLogo } = require("./functions.js");

describe("findDriverAvatar", () => {
	it("names the cutout of a driver who has one", () => {
		assert.equal(findDriverAvatar("lewis-hamilton"), "lewis-hamilton.webp");
	});

	it("takes the photo from Wikipedia for a driver without a cutout", () => {
		assert.equal(findDriverAvatar("jim-clark"), "photos/jim-clark.webp");
	});

	it("gives the default silhouette to a driver without a cutout or a photo", () => {
		assert.equal(findDriverAvatar("juan-manuel-fangio"), "default-driver-avatar.webp");
		// Their page leads with a photo of their car, turned down
		assert.equal(findDriverAvatar("adolf-brudes"), "default-driver-avatar.webp");
	});

	describe("with a cutout dropped by hand, not converted yet", () => {
		const cutout = path.join(__dirname, "../assets/images/drivers/hand-dropped-driver.png");

		after(() => fs.rmSync(cutout, { force: true }));

		it("still finds it as a PNG", () => {
			fs.writeFileSync(cutout, "");

			assert.equal(findDriverAvatar("hand-dropped-driver"), "hand-dropped-driver.png");
		});
	});
});

describe("findTeamLogo", () => {
	it("names the logo of a team that has one", () => {
		assert.equal(findTeamLogo("ferrari"), "ferrari.webp");
	});

	it("gives the default logo to a team without one", () => {
		assert.equal(findTeamLogo("team-lotus"), "default-team-logo.webp");
	});
});
