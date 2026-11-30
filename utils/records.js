/**
 * Finds a Record and who holds it: everyone tied on the best mark, in the order given
 * @param {object[]} candidates - The drivers, the teams or the circuits
 * @param {(candidate: object) => number} mark - A candidate's mark, such as a driver's World titles
 * @returns {{ count: number, holders: object[] }|null} The best mark and its holders, or null when nobody has any
 */
function findRecord(candidates, mark) {
	const count = candidates.reduce((best, candidate) => Math.max(best, mark(candidate)), 0);

	if (!count) return null;

	return { count, holders: candidates.filter((candidate) => mark(candidate) === count) };
}

// The teams that won the most, each with its colour: beyond them, the areas would be too thin to tell apart
const SHARES_OF_WINS_TEAMS = 8;

/**
 * Computes each Team's Share of wins season by season, the teams that won the most named and the others together
 * A car shared in the 1950s gives its team a single win
 * @param {{ season: number, teamSlugs: (string|null)[] }[]} grandsPrix - Every Grand Prix raced, with the slugs of its winners' teams, null for a team Formulix does not follow
 * @param {{ name: string, slug: string, color: string }[]} teams - The teams
 * @param {number} [teamCount] - How many teams are named
 * @returns {{ teams: { name: string, slug: string, color: string, wins: number }[], seasons: { season: number, grandsPrix: number, wins: number[], others: number }[] }} The named teams, the most wins first, and each season's wins of each of them, in the same order, and of the others
 */
function computeSharesOfWins(grandsPrix, teams, teamCount = SHARES_OF_WINS_TEAMS) {
	const wins = grandsPrix.map(({ season, teamSlugs }) => ({ season, teamSlug: teamSlugs[0] ?? null }));
	const totals = Map.groupBy(wins.filter(({ teamSlug }) => teamSlug !== null), ({ teamSlug }) => teamSlug);
	const namedTeams = teams
		.map(({ name, slug, color }) => ({ name, slug, color, wins: totals.get(slug)?.length ?? 0 }))
		.filter(({ wins: count }) => count > 0)
		.sort((a, b) => b.wins - a.wins || a.name.localeCompare(b.name))
		.slice(0, teamCount);
	const seasons = [...Map.groupBy(wins, ({ season }) => season)]
		.sort(([a], [b]) => a - b)
		.map(([season, seasonWins]) => {
			const teamWins = namedTeams.map(({ slug }) => seasonWins.filter(({ teamSlug }) => teamSlug === slug).length);

			return { season, grandsPrix: seasonWins.length, wins: teamWins, others: seasonWins.length - teamWins.reduce((total, count) => total + count, 0) };
		});

	return { teams: namedTeams, seasons };
}

module.exports = { findRecord, computeSharesOfWins };
