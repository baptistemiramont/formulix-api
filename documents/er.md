# Entity Relationship Diagram

[Back to Home](../README.md)

```mermaid
erDiagram
    DRIVER {
        int id PK
        string firstName
        string lastName
        string country
        int worldChampionshipsTitle
        int podiums
        int grandPrixParticipation
    }

    TEAM {
        int id PK
        string name
        string fullName
        int worldChampionships
        int firstTeamEntry
    }

    DRIVER_TEAM {
        int driverId FK
        int teamId FK
        bool isActive
    }

    DRIVER ||--o{ DRIVER_TEAM : "is in"
	TEAM ||--|{ DRIVER_TEAM : "has"
```
