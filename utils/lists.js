const { LISTS } = require("./constants.js");

// The team filter's value for the drivers without a Current team
const NO_CURRENT_TEAM = "none";

const STATUS_FILTER = {
	values: ["active", "inactive"],
	matches: ({ isActive }, status) => isActive === (status === "active")
};

/**
 * What each list searches and how it filters, as the app asks for them in the query
 * A filter with values only takes one of them; a filter with an option lists, for the app, the values its items take
 */
const LIST_SPECS = {
	drivers: {
		searchFields: ({ firstName, lastName }) => [firstName, lastName],
		filters: {
			team: {
				matches: ({ currentTeam }, slug) => (slug === NO_CURRENT_TEAM ? !currentTeam : currentTeam?.slug === slug),
				option: ({ currentTeam }) => (currentTeam
					? { value: currentTeam.slug, label: currentTeam.name }
					: { value: NO_CURRENT_TEAM, label: null })
			},
			nationality: {
				matches: ({ country }, nationality) => country === nationality,
				option: ({ country }) => ({ value: country, label: country })
			},
			champion: {
				values: ["true"],
				matches: ({ worldChampionshipsTitle }) => worldChampionshipsTitle > 0
			}
		}
	},
	teams: {
		searchFields: ({ name, fullName }) => [name, fullName],
		filters: {
			status: STATUS_FILTER,
			titled: {
				values: ["true"],
				matches: ({ worldChampionships }) => worldChampionships > 0
			}
		}
	},
	circuits: {
		searchFields: ({ name, locality, country }) => [name, locality, country],
		filters: {
			status: STATUS_FILTER,
			country: {
				matches: ({ country }, value) => country === value,
				option: ({ country }) => ({ value: country, label: country })
			}
		}
	}
};

/**
 * Reduces a text to the words a search compares: lower case, without accents, split on anything but letters and digits
 * @param {string} text - The text
 * @returns {string[]} Its words
 */
function toSearchWords(text) {
	return text
		.normalize("NFD")
		.replace(/\p{Mark}/gu, "")
		.toLowerCase()
		.split(/[^\p{Letter}\p{Number}]+/u)
		.filter(Boolean);
}

/**
 * Whether fields answer a search: each word searched starts one of their words, so "ham" finds Hamilton and not Graham
 * @param {(string|null)[]} fields - The fields searched, such as a driver's first and last names
 * @param {string} search - The search
 * @returns {boolean} Whether every word of the search starts a word of the fields
 */
function matchesSearch(fields, search) {
	const words = fields.filter(Boolean).flatMap(toSearchWords);

	return toSearchWords(search).every((searched) => words.some((word) => word.startsWith(searched)));
}

/**
 * Reads the query of a list request: its search, page and filters, each given once
 * @param {object} query - The request query, as Express parses it
 * @param {object} filters - The filters of the list, from LIST_SPECS
 * @returns {{ error: string } | { search: string, page: number|null, chosen: Object<string, string> }} What the request asks for
 */
function readQuery(query, filters) {
	for (const name of ["search", "page", ...Object.keys(filters)]) {
		if (query[name] !== undefined && typeof query[name] !== "string") return { error: `${name} must be given once` };
	}

	const search = (query.search ?? "").trim();

	if (search.length > LISTS.SEARCH_MAX_LENGTH) {
		return { error: `search must not exceed ${LISTS.SEARCH_MAX_LENGTH} characters` };
	}

	if (query.page !== undefined && !/^[1-9]\d*$/.test(query.page)) {
		return { error: "page must be a whole number from 1" };
	}

	const chosen = {};

	for (const [name, { values }] of Object.entries(filters)) {
		const value = query[name];

		if (!value) continue;
		if (values && !values.includes(value)) return { error: `${name} must be ${values.join(" or ")}` };

		chosen[name] = value;
	}

	return { search, page: query.page === undefined ? null : Number(query.page), chosen };
}

/**
 * Lists the values a filter's items take, counted among the items the other filters keep
 * @param {object[]} items - Every item of the list, for the name of a value none of the kept items takes
 * @param {object[]} keptItems - The items the search and the other filters keep
 * @param {(item: object) => { value: string, label: string|null }} option - The value an item takes, and its name
 * @param {string} [chosenValue] - The value chosen, listed even when no kept item takes it
 * @returns {{ value: string, label: string|null, count: number }[]} The values by name, those without one last
 */
function countOptions(items, keptItems, option, chosenValue) {
	const options = new Map();

	for (const item of keptItems) {
		const { value, label } = option(item);
		const counted = options.get(value) ?? { value, label, count: 0 };

		options.set(value, { ...counted, count: counted.count + 1 });
	}

	if (chosenValue && !options.has(chosenValue)) {
		const chosenItem = items.find((item) => option(item).value === chosenValue);

		options.set(chosenValue, { value: chosenValue, label: chosenItem ? option(chosenItem).label : chosenValue, count: 0 });
	}

	return [...options.values()].sort((a, b) => {
		if ((a.label === null) !== (b.label === null)) return a.label === null ? 1 : -1;

		return (a.label ?? "").localeCompare(b.label ?? "");
	});
}

/**
 * Answers a list request: the items its search and filters keep, in their order, and with a page asked, that page alone,
 * along with the total, the page count and each filter's options
 * @param {object[]} items - Every item of the list, in the order the app shows them
 * @param {object} query - The request query
 * @param {{ searchFields: (item: object) => (string|null)[], filters: object }} spec - The list's search and filters, from LIST_SPECS
 * @returns {{ error: string } | { data: object[], meta?: object }} The answer, or what is wrong with the query
 */
function listItems(items, query, { searchFields, filters }) {
	const read = readQuery(query, filters);

	if (read.error) return read;

	const { search, page, chosen } = read;
	const chosenFilters = Object.entries(chosen);

	// An item kept by the search and by every chosen filter, but the one left out
	const isKept = (item, leftOut) => (!search || matchesSearch(searchFields(item), search))
		&& chosenFilters.every(([name, value]) => name === leftOut || filters[name].matches(item, value));

	const keptItems = items.filter((item) => isKept(item));

	if (page === null) return { data: keptItems };

	const pageCount = Math.max(1, Math.ceil(keptItems.length / LISTS.PAGE_SIZE));
	const currentPage = Math.min(page, pageCount);
	const options = {};

	for (const [name, { option }] of Object.entries(filters)) {
		if (option) options[name] = countOptions(items, items.filter((item) => isKept(item, name)), option, chosen[name]);
	}

	return {
		data: keptItems.slice((currentPage - 1) * LISTS.PAGE_SIZE, currentPage * LISTS.PAGE_SIZE),
		meta: {
			total: keptItems.length,
			page: currentPage,
			pageCount,
			pageSize: LISTS.PAGE_SIZE,
			filters: options
		}
	};
}

/**
 * Orders the drivers as the app shows them: the current grid team by team, then from the latest season raced to the oldest, the best placed first
 * @param {object[]} drivers - The drivers, each with their id, names and Current team
 * @param {{ driverId: number, season: number, position: number|null }[]} standings - The Drivers' standings of every season
 * @returns {object[]} The drivers, in order
 */
function orderDrivers(drivers, standings) {
	const latestStandings = new Map();

	for (const standing of standings) {
		if ((latestStandings.get(standing.driverId)?.season ?? 0) < standing.season) latestStandings.set(standing.driverId, standing);
	}

	return [...drivers].sort((a, b) => {
		if (a.currentTeam && b.currentTeam && a.currentTeam.slug !== b.currentTeam.slug) return a.currentTeam.slug < b.currentTeam.slug ? -1 : 1;
		if (Boolean(a.currentTeam) !== Boolean(b.currentTeam)) return a.currentTeam ? -1 : 1;

		const [standingA, standingB] = [latestStandings.get(a.id), latestStandings.get(b.id)];
		const seasonOrder = (standingB?.season ?? 0) - (standingA?.season ?? 0);
		const positionOrder = (standingA?.position ?? Infinity) - (standingB?.position ?? Infinity);

		return seasonOrder || positionOrder || a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName);
	});
}

/**
 * Orders the teams as the app shows them: the grid in its own order, then the teams that left it, the latest first
 * @param {object[]} teams - The teams, the grid in its own order
 * @returns {object[]} The teams, in order
 */
function orderTeams(teams) {
	return [...teams].sort((a, b) => {
		if (a.isActive && !b.isActive) return -1;
		if (!a.isActive && b.isActive) return 1;
		// The grid keeps its own order, the teams that left it follow, the latest first
		if (a.isActive) return 0;
		return b.yearOfEnd - a.yearOfEnd || b.yearOfStart - a.yearOfStart;
	});
}

/**
 * Orders the circuits as the app shows them: the active ones first, then by name
 * @param {object[]} circuits - The circuits
 * @returns {object[]} The circuits, in order
 */
function orderCircuits(circuits) {
	return [...circuits].sort((a, b) => {
		if (a.isActive && !b.isActive) return -1;
		if (!a.isActive && b.isActive) return 1;
		return a.name.localeCompare(b.name);
	});
}

module.exports = {
	LIST_SPECS,
	NO_CURRENT_TEAM,
	listItems,
	matchesSearch,
	orderDrivers,
	orderTeams,
	orderCircuits
};
