const { Driver, Team } = require("../models/index.js");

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
			return res.status(500).json({ message: error });
		}
	},
	async getTeam(req, res) {
		try {
			let team = await Team.findOne({
				where: { slug: req.params.slug },
				include: {
					model: Driver,
					attributes: ["id", "firstName", "lastName", "slug", "avatar"],
					through: { attributes: ["isActive"] }
				}
			});

			if (team === null) {
				return res.status(404).json({ message: "No team found" });
			}

			const {
				id,
				name,
				fullName,
				slug,
				worldChampionships,
				firstTeamEntry,
				favicon,
				color,
				Drivers
			} = team.toJSON();

			team = {
				id,
				name,
				fullName,
				slug,
				worldChampionships,
				firstTeamEntry,
				favicon,
				color,
				drivers: Drivers.map((driver) => {
					const { isActive } = driver.Driver_Team;

					return {
						id: driver.id,
						firstName: driver.firstName,
						lastName: driver.lastName,
						slug: driver.slug,
						avatar: `/assets/images/drivers/${driver.avatar}`,
						isActive
					};
				}
				)
			};

			return res.status(200).json({
				message: "ok",
				data: team
			});
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async createTeam(req, res) {
		try {
			const team = await Team.create(req.body);

			return res.status(201).json({
				message: "Team created successfully",
				data: team
			});
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async updateTeam(req, res) {
		try {
			await Team.update(req.body, { where: { id: req.params.id } });

			return res.status(200).json({ message: "Team updated successfully" });
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
	async deleteTeam(req, res) {
		try {
			await Team.destroy({ where: { id: req.params.id } });

			return res.status(200).json({ message: "Team deleted successfully" });
		} catch (error) {
			return res.status(500).json({ message: error });
		}
	},
};

module.exports = { TeamController };