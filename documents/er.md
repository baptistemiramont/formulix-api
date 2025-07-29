# Entity Relationship Diagram

[Back to Home](../README.md)

```mermaid
erDiagram
    DRIVER {
        int id PK
        int teamId FK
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
        string logoFilename
        string color
        int worldChampionships
        int yearOfEntry
    }

    FORMER_TEAM {
        int id PK
        int teamId FK
        string name
        string logoFilename
        int yearOfStart
        int yearOfEnd
    }

    DRIVER_FORMER_TEAM {
        int driverId PK, FK
        int formerTeamId PK, FK
    }

    DRIVER ||--|| TEAM : "drives for"
    DRIVER ||--o{ DRIVER_FORMER_TEAM : "has driven for"
    FORMER_TEAM ||--o{ DRIVER_FORMER_TEAM : "has drivers"
    TEAM ||--o{ FORMER_TEAM : "has former names"
```
