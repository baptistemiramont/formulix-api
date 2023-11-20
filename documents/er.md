# Entity Relationship Diagram

[Back to Home](../README.md)

```mermaid
erDiagram
    DRIVER ||--|{ TEAM_DRIVER : "is part of"
    TEAM ||--|{ TEAM_DRIVER : "has"
    DRIVER ||--o| TEAM : "is currently in"

    TEAM_DRIVER {
        int driverId FK
        int teamId FK
        bool isActive
        date startDate
        date endDate
    }

    DRIVER {
        int id PK
        string firstName
        string lastName
        string country
        int worldChampionshipsTitle
        int podiums
		int grandPrixParticipation
        int currentTeamId FK
    }

    TEAM {
        int id PK
        string name
        string fullName
        int worldChampionships
        int firstTeamEntry
    }
```
