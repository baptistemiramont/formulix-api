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

module.exports = { checkToken };