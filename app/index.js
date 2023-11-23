const { app } = require("./app.js");
const { connect } = require("./database/connect.js");

const port = process.env.API_PORT || 3000;

(async () => {
	await connect()
		.then(() => {
			app.listen(port, () => console.log(`Server is listening on port ${port} 🚀`));
		});
})();