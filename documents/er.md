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
        string country
        int worldChampionshipsTitle
        int podiums
        int grandPrixParticipation
    }

    TEAM {
        int id PK
        bool isActive
        string name
        string fullName
        string slug
        string logoFilename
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
        string logoFilename
        int yearOfStart
        int yearOfEnd
    }

    DRIVER_TEAM_DETAIL {
        int driverId PK, FK
        int teamDetailId PK, FK
    }

    DRIVER ||--|| TEAM : ""
    DRIVER ||--o{ DRIVER_TEAM_DETAIL : ""
    TEAM_DETAIL ||--o{ DRIVER_TEAM_DETAIL : ""
    TEAM ||--o{ TEAM_DETAIL : ""
```
