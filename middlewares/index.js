const crypto = require("crypto");

async function checkToken(request, response, next) {
	try {
		const { apikey: userApiKey } = request.headers;

		if (!userApiKey) {
			return response.status(401).json({ message: "API key is required" });
		}

		const apiKey = process.env.API_KEY;

		if (userApiKey !== apiKey) {
			return response.status(401).json({ message: "Invalid API key" });
		}

		next();
	} catch (error) {
		response.status(500).json({ message: error.message });
	}
}

/**
 * Compares two secrets in constant time, whatever their lengths
 * @param {string} given - The secret sent by the client
 * @param {string} expected - The secret set on the server
 * @returns {boolean} Whether both secrets match
 */
function isSameSecret(given, expected) {
	const hash = (value) => crypto.createHash("sha256").update(value).digest();

	return crypto.timingSafeEqual(hash(given), hash(expected));
}

async function checkRefreshToken(request, response, next) {
	try {
		const refreshToken = process.env.REFRESH_TOKEN;

		if (!refreshToken) {
			return response.status(503).json({ message: "Figures refresh is not configured" });
		}

		const [scheme, userToken] = (request.headers.authorization || "").split(" ");

		if (scheme !== "Bearer" || !userToken || !isSameSecret(userToken, refreshToken)) {
			return response.status(401).json({ message: "Invalid refresh token" });
		}

		next();
	} catch (error) {
		response.status(500).json({ message: error.message });
	}
}

module.exports = { checkToken, checkRefreshToken };