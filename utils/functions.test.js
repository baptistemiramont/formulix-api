const { describe, it } = require("node:test");
const assert = require("node:assert/strict");
const { findDriverAvatar, findTeamLogo } = require("./functions.js");

describe("findDriverAvatar", () => {
	it("names the photo of a driver who has one", () => {
		assert.equal(findDriverAvatar("lewis-hamilton"), "lewis-hamilton.png");
	});

	it("gives the default silhouette to a driver without a photo", () => {
		assert.equal(findDriverAvatar("juan-manuel-fangio"), "default-driver-avatar.png");
	});
});

describe("findTeamLogo", () => {
	it("names the logo of a team that has one", () => {
		assert.equal(findTeamLogo("ferrari"), "ferrari.png");
	});

	it("gives the default logo to a team without one", () => {
		assert.equal(findTeamLogo("team-lotus"), "default-team-logo.png");
	});
});
