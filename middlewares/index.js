const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const { STATUS_CODES } = require("http");

function checkToken(request, response, next) {
	const apiKey = process.env.API_KEY;

	if (!apiKey) {
		return response.status(503).json({ message: "API key is not configured" });
	}

	const { apikey: userApiKey } = request.headers;

	if (!userApiKey) {
		return response.status(401).json({ message: "API key is required" });
	}

	if (!isSameSecret(userApiKey, apiKey)) {
		return response.status(401).json({ message: "Invalid API key" });
	}

	next();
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

function checkRefreshToken(request, response, next) {
	const refreshToken = process.env.REFRESH_TOKEN;

	if (!refreshToken) {
		return response.status(503).json({ message: "Figures refresh is not configured" });
	}

	const [scheme, userToken] = (request.headers.authorization || "").split(" ");

	if (scheme !== "Bearer" || !userToken || !isSameSecret(userToken, refreshToken)) {
		return response.status(401).json({ message: "Invalid refresh token" });
	}

	next();
}

/**
 * Answers a request no route matched
 */
function handleNotFound(request, response) {
	response.status(404).json({ message: STATUS_CODES[404] });
}

/**
 * Answers an error passed on by a route or a middleware
 * A client error, such as a malformed body, says what went wrong; a server failure only shows its details in the logs
 * @param {Error & { status?: number, expose?: boolean }} error - The error, with the status and exposure a middleware set
 */
function handleError(error, request, response, next) {
	if (response.headersSent) return next(error);

	const status = error.status >= 400 && error.status < 500 ? error.status : 500;

	if (status === 500) console.error(error);

	response.status(status).json({ message: status < 500 && error.expose ? error.message : STATUS_CODES[status] });
}

/**
 * Leads the address of an image since converted to WebP, such as one an app kept in its cache, to the WebP that replaced it
 * @param {string} imagesPath - The folder the images are served from
 * @returns {Function} The middleware, to put before the images are served
 */
function findConvertedImage(imagesPath) {
	return (request, response, next) => {
		const { dir, name, ext } = path.posix.parse(request.path);

		if (/^\.(png|jpe?g|gif)$/i.test(ext) && !request.path.includes("..") && !fs.existsSync(path.join(imagesPath, request.path))) {
			const webp = path.posix.join(dir, `${name}.webp`);

			if (fs.existsSync(path.join(imagesPath, webp))) request.url = webp;
		}

		next();
	};
}

module.exports = { checkToken, checkRefreshToken, findConvertedImage, handleNotFound, handleError };
