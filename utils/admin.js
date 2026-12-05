const { RESOURCES_PATH } = require("./constants.js");

/**
 * Sends a refresh to the API, through the admin route that takes it
 * @param {string} route - The admin route, e.g. "/drivers"
 * @param {object} body - The body to send
 * @returns {Promise<object>} The data the API answered
 */
async function sendRefresh(route, body) {
	const { API_URL, REFRESH_TOKEN } = process.env;
	const response = await fetch(`${API_URL}${RESOURCES_PATH.ENDPOINTS_ROOT}/admin${route}`, {
		method: "PUT",
		headers: {
			"Content-Type": "application/json",
			Authorization: `Bearer ${REFRESH_TOKEN}`
		},
		body: JSON.stringify(body)
	});
	const { message, data } = await response.json().catch(() => ({}));

	if (!response.ok) {
		throw new Error(`The API answered ${response.status} to ${route}: ${message || response.statusText}`);
	}

	return data;
}

/**
 * Runs a refresh script: with --snapshot, it only writes its snapshots, otherwise it sends them to the API too
 * A failure ends the script with an error, which fails the workflow running it
 * @param {(options: { isSnapshot: boolean }) => Promise<void>} refresh - The refresh, told whether it only writes its snapshots
 */
async function runRefresh(refresh) {
	const isSnapshot = process.argv.includes("--snapshot");

	try {
		// Checked first: a refresh that cannot send would still rewrite its snapshots
		if (!isSnapshot && (!process.env.API_URL || !process.env.REFRESH_TOKEN)) {
			throw new Error("API_URL and REFRESH_TOKEN are required");
		}

		await refresh({ isSnapshot });
	} catch (error) {
		console.error(`❌ ${error.message}`);
		process.exit(1);
	}
}

module.exports = { sendRefresh, runRefresh };
