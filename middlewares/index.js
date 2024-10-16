async function checkToken(request, response, next) {
	try {
		const { authorization: bearer } = request.headers;

		if (!bearer) {
			return response.status(401).json({ message: "Token is required" });
		}

		const token = bearer.split("Bearer")[1]?.trim();

		if (!token) {
			return response.status(401).json({ message: "Token is required" });
		}

		const apiKey = process.env.API_KEY;

		if (token !== apiKey) {
			return response.status(401).json({ message: "Invalid token" });
		}

		next();
	} catch (error) {
		response.status(500).json({ message: error.message });
	}
}

module.exports = { checkToken };