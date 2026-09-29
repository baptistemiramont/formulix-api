const { app } = require("./app.js");
const { startReminders } = require("./jobs/reminders.js");

const port = process.env.API_PORT || 3000;

app.listen(port, () => {
	console.log(`Server is listening on port ${port} 🚀`);
	startReminders();
});
