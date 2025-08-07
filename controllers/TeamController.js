const { Driver, DriverTeamDetail, TeamDetail, Team } = require("../models/index.js");
const { formatDriverAvatar } = require("../utils/functions.js");

const TeamController = {
	async getTeams(req, res) {
		try {
			const teams = await Team.findAll();

			if (!teams.length) {
				return res.status(404).json({ message: "No team found" });
			}

			const sortedTeams = teams.map((team) => {
				const { id, isActive, name, fullName, slug, worldChampionships, yearOfStart, yearOfEnd, logo, color } = team.toJSON();

				return {
					id,
					isActive,
					name,
					fullName,
					slug,
					worldChampionships,
					yearOfStart,
					yearOfEnd,
					logo,
					color
				};
			}).sort((a, b) => {
				if (a.isActive && !b.isActive) return -1;
				if (!a.isActive && b.isActive) return 1;
				return 0;
			});

			return res.status(200).json({
				message: "ok",
				data: sortedTeams
			});
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	},
	async getTeam(req, res) {
		try {
			const team = await Team.findOne({
				where: { slug: req.params.slug },
				include: [
					{
						model: TeamDetail,
						include: [
							{
								model: Driver,
								attributes: ["id", "firstName", "lastName", "slug", "avatar"],
								through: {
									model: DriverTeamDetail,
									attributes: []
								}
							}
						]
					},
					{
						model: Driver,
						attributes: ["slug"],
					}
				]
			});

			if (team === null) {
				return res.status(404).json({ message: "No team found" });
			}

			const { id, isActive, name, fullName, slug, logo, color, worldChampionships, yearOfStart, yearOfEnd, TeamDetails, Drivers } = team.toJSON();

			const currentDrivers = Drivers.map(({ slug }) => slug);
			const mappedDrivers = new Map();
			const teamWithDetails = {
				id,
				isActive,
				name,
				fullName,
				slug,
				logo,
				color,
				worldChampionships,
				yearOfStart,
				yearOfEnd,
			};

			teamWithDetails.teamDetails = TeamDetails.map((teamDetail) => {
				const { id, name, slug, yearOfStart, yearOfEnd, logo, Drivers } = teamDetail.toJSON();

				Drivers.forEach((driver) => {
					mappedDrivers.set(driver.slug, {
						id: driver.id,
						firstName: driver.firstName,
						lastName: driver.lastName,
						slug: driver.slug,
						avatar: driver.avatar
					});
				});

				return { id, name, slug, yearOfStart, yearOfEnd, logo };
			});

			teamWithDetails.drivers = Array.from(mappedDrivers, ([, driver]) => ({
				id: driver.id,
				isCurrentDriver: currentDrivers.includes(driver.slug),
				firstName: driver.firstName,
				lastName: driver.lastName,
				slug: driver.slug,
				avatar: formatDriverAvatar(driver.avatar),
			}));


			return res.status(200).json({
				message: "ok",
				data: teamWithDetails
			});
		} catch (error) {
			console.error(error);
			return res.status(500).json({ message: error.message });
		}
	}
};

module.exports = { TeamController };