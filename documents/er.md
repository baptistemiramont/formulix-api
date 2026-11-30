# Entity Relationship Diagram

[Back to Home](../README.md)

```mermaid
erDiagram
    DRIVER {
        int id PK
        int currentTeamId FK
        string firstName
        string lastName
        string slug
        string avatar
        string country
        int worldChampionshipsTitle
        int podiums
        int grandPrixParticipation
        int fastestLaps
        int retirements
        json bestFinish
        json firsts
        json recentForm
        int raceNumber
        string code
        date dateOfBirth
        string wikipediaUrl
    }

    TEAM {
        int id PK
        bool isActive
        string name
        string fullName
        string slug
        string logo
        string color
        int worldChampionships
        int yearOfStart
        int yearOfEnd
    }

    TEAM_DETAIL {
        int id PK
        int teamId FK
        string name
        string slug
        string logo
        int yearOfStart
        int yearOfEnd
    }

    DRIVER_TEAM_DETAIL {
        int driverId PK, FK
        int teamDetailId PK, FK
    }

    CIRCUIT {
        int id PK
        string slug
        string name
        string locality
        string country
        string countryCode
        double latitude
        double longitude
        bool isActive
    }

    GRAND_PRIX {
        int id PK
        int circuitId FK
        int season
        int round
        string name
        string poleJolpicaId
        string poleName
        string poleSlug
        string poleTeamName
        string poleTeamSlug
    }

    GRAND_PRIX_WINNER {
        int id PK
        int grandPrixId FK
        string driverJolpicaId
        string driverName
        string driverSlug
        string teamName
        string teamSlug
    }

    STANDING {
        int id PK
        int teamId FK
        int season
        int position
        float points
        int wins
        bool isExcluded
        bool isFinal
        bool isClinched
    }

    DRIVER_STANDING {
        int id PK
        int driverId FK
        int season
        int position
        float points
        int wins
        bool isExcluded
        bool isFinal
        bool isClinched
        json teams
    }

    ROUND_STANDING {
        int id PK
        int teamId FK
        int season
        int round
        int position
        float points
    }

    DRIVER_ROUND_STANDING {
        int id PK
        int driverId FK
        int season
        int round
        int position
        float points
    }

    RACE_RESULT {
        int id PK
        int driverId FK
        int season
        int round
        string result
        float points
        int grid
        string teamName
        string teamSlug
    }

    SUBSCRIPTION {
        int id PK
        string endpoint
        string p256dh
        string auth
        string timeZone
        int remindedSeason
        int remindedRound
    }

    TEAM |o--o{ DRIVER : ""
    DRIVER ||--o{ DRIVER_TEAM_DETAIL : ""
    TEAM_DETAIL ||--o{ DRIVER_TEAM_DETAIL : ""
    TEAM ||--o{ TEAM_DETAIL : ""
    TEAM ||--o{ STANDING : ""
    DRIVER ||--o{ DRIVER_STANDING : ""
    TEAM ||--o{ ROUND_STANDING : ""
    DRIVER ||--o{ DRIVER_ROUND_STANDING : ""
    DRIVER ||--o{ RACE_RESULT : ""
    CIRCUIT ||--o{ GRAND_PRIX : ""
    GRAND_PRIX ||--|{ GRAND_PRIX_WINNER : ""
```
