const TABLE_NAMES = {
	TEAMS: "Teams",
	TEAM_NAMES: "TeamNames",
	DRIVERS: "Drivers",
	DRIVER_TEAM_NAMES: "DriverTeamNames",
	CIRCUITS: "Circuits",
	GRANDS_PRIX: "GrandsPrix",
	GRAND_PRIX_WINNERS: "GrandPrixWinners",
	CONSTRUCTORS_STANDINGS: "ConstructorsStandings",
	DRIVER_STANDINGS: "DriverStandings",
	CONSTRUCTORS_ROUND_STANDINGS: "ConstructorsRoundStandings",
	DRIVER_ROUND_STANDINGS: "DriverRoundStandings",
	RACE_RESULTS: "RaceResults",
	SUBSCRIPTIONS: "Subscriptions"
};

const RESOURCES_PATH = {
	ENDPOINTS_ROOT: "/api/v1",
	TEAMS_ASSETS: "/assets/images/teams",
	DRIVERS_ASSETS: "/assets/images/drivers"
};

// What a driver without a photo, or a team without a logo, shows instead, by images folder
const DEFAULT_IMAGES = {
	drivers: "default-driver-avatar.webp",
	teams: "default-team-logo.webp"
};

// The images are served in WebP: a tenth of a cutout's PNG, half of a photo's JPEG, at the same size
const IMAGES = {
	// As wide as a cutout, about twice what a card shows
	WIDTH: 440,
	QUALITY: 80,
	// The edges of a cutout blur first: their transparency keeps more detail than the picture
	ALPHA_QUALITY: 90
};

const JOLPICA = {
	API_URL: "https://api.jolpi.ca/ergast/f1",
	PAGE_SIZE: 100,
	// Jolpica documents 4 requests per second and 500 per hour, but throttles long bursts sooner (429 and Retry-After)
	MIN_DELAY_MS: 350,
	// A run of more requests than an hour allows keeps to 480 an hour, under the 500
	HOURLY_DELAY_MS: 7500,
	// How long a throttled request waits when Jolpica does not say: past the hourly limit, a burst's pause would not do
	RETRY_AFTER_S: 5,
	HOURLY_RETRY_AFTER_S: 60,
	MAX_ATTEMPTS: 5,
	// Jolpica turns down a request sent with Node's own User-Agent, answering 403 since November 2026: it asks for the app's name and version
	USER_AGENT: "FormulixRefresh/1.0 (https://github.com/baptistemiramont/formulix-api)"
};

const WIKIPEDIA = {
	API_URL: "https://en.wikipedia.org/w/api.php",
	// Where a driver's page leads with no free photo of them, their Wikidata item may have one
	WIKIDATA_API_URL: "https://www.wikidata.org/w/api.php",
	// Wikimedia asks every client to say who it is and how to reach its author
	USER_AGENT: "FormulixPortraits/1.0 (https://github.com/baptistemiramont/formulix-api)",
	// Wikimedia reduces the photo itself, to the width the API serves
	PHOTO_WIDTH: IMAGES.WIDTH,
	// The most titles, or Wikidata items, a query takes
	BATCH_SIZE: 50
};

// The refreshes send every Grand Prix, every driver or every drivers' standing at once, beyond the 100kb body parsers accept by default
const ADMIN_BODY_LIMIT = "5mb";

const CACHE = {
	// An image keeps its file name when it changes: a day is how long a new one may take to show
	IMAGES_MAX_AGE: "1d",
	// Drivers, teams and circuits only change with the weekly refresh or a deployment
	REFERENCE_DATA: "private, max-age=300"
};

const LISTS = {
	// Fills whole rows on the two, three and four columns of the app
	PAGE_SIZE: 24,
	// Longer than any name: a longer search is not a name
	SEARCH_MAX_LENGTH: 100
};

const CALENDAR = {
	// The calendar only changes when a Grand Prix is moved: read again from Jolpica a few times a day
	MAX_AGE_MS: 6 * 60 * 60 * 1000,
	// The Next Grand Prix is kept as long as the reference data, and never past its race start, when the next one takes its place
	NEXT_GRAND_PRIX_MAX_AGE_S: 300
};

// Today's points system, which a running season is scored under: 25 points to a Grand Prix winner and 18 to the second, 8 and 7 in a sprint
// A Team can finish first and second with its two cars
const POINTS_AT_STAKE = {
	DRIVER: { GRAND_PRIX: 25, SPRINT: 8 },
	TEAM: { GRAND_PRIX: 25 + 18, SPRINT: 8 + 7 }
};

const REMINDERS = {
	// A Reminder reaches each device three days before the race day, at 10 am in its time zone
	DAYS_BEFORE: 3,
	LOCAL_HOUR: 10,
	// Often enough to reach every time zone soon after 10 am, the ones offset by half an hour too
	CHECK_INTERVAL_MS: 5 * 60 * 1000,
	// The push services of Chrome, Chromium (jmt17.google.com), Safari, Firefox and Edge, the only hosts the API sends to
	PUSH_SERVICES: ["fcm.googleapis.com", "google.com", "push.apple.com", "push.services.mozilla.com", "notify.windows.com"],
	// A unique index holds 3072 bytes, four per utf8mb4 character
	ENDPOINT_MAX_LENGTH: 760,
	// Push services ask the sender for a way to reach them
	VAPID_SUBJECT: "https://formulix.baptistemiramont.fr",
	// A push subscription weighs a few hundred bytes
	BODY_LIMIT: "4kb"
};

module.exports = { TABLE_NAMES, RESOURCES_PATH, DEFAULT_IMAGES, IMAGES, JOLPICA, WIKIPEDIA, ADMIN_BODY_LIMIT, CACHE, LISTS, CALENDAR, POINTS_AT_STAKE, REMINDERS };
