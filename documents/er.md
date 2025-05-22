# Entity Relationship Diagram

[Back to Home](../README.md)

```mermaid
erDiagram
    DRIVER {
        int id PK
        string firstName
        string lastName
        string slug
        string country
        int worldChampionshipsTitle
        int podiums
        int grandPrixParticipation
    }

    TEAM {
        int id PK
        string name
        string fullName
        string slug
        int worldChampionships
        int firstTeamEntry
    }

    DRIVER_TEAM {
        int driverId PK, FK
        int teamId PK, FK
        bool isActive
    }

    DRIVER ||--o{ DRIVER_TEAM : "drives for"
    TEAM ||--o{ DRIVER_TEAM : employs
```
