# Formulix

Formula 1 drivers, teams and circuits, from the current grid back through their history, served to the Formulix app.

## Language

### Circuits

**Circuit**:
The venue a Grand Prix is raced at, whatever layout it used over the years.
_Avoid_: Track, venue

**Active circuit**:
A circuit on the calendar of the latest season, raced there yet or not.
_Avoid_: Current circuit

**Pole position**:
Starting a Grand Prix first on the grid, whoever set the fastest qualifying time.
_Avoid_: Fastest qualifier

### Teams

**Team**:
An entry on the grid followed through its successive names and owners, such as Tyrrell, BAR, Honda, Brawn then Mercedes.
_Avoid_: Constructor

**Constructors' title**:
A constructors' championship won by a Team, whichever of its names it raced under that season, counted only once its season is over.
_Avoid_: World championship, World title

**Constructors' standing**:
A Team's place in the constructors' championship of a season, from 1958 on, final once the season is over. A Team excluded from the championship, or without a point in the seasons that left such teams unranked, is unclassified: below the last one ranked.
_Avoid_: Ranking, rank

### Figures

**Figures**:
A driver's career podiums, GP starts and world titles, recomputed from race results.
_Avoid_: Stats, numbers

**GP start**:
A Grand Prix the driver actually started; a withdrawal before the start (no lap covered) is an entry but not a start, while a retirement on lap one is a start.
_Avoid_: Participation, entry

**Podium**:
A Grand Prix race finish in the top three; sprint races do not count.

**World title**:
A drivers' championship won, counted only once its season is over.
_Avoid_: Championship (alone, it also means the season)

**Drivers' standing**:
A driver's place in the drivers' championship of a season, final once the season is over. A driver disqualified from the championship, or without a point in the seasons that left such drivers unranked, is unclassified: below the last one ranked.
_Avoid_: Ranking, rank

**Race number**:
The number a driver races under today, which the world champion may swap for 1; a retired driver keeps the last one they raced under.
_Avoid_: Permanent number (it changes with a title or a driver's choice)

### Reminders

**Race start**:
When the lights go out for the race of a Grand Prix; practice, qualifying and sprint sessions do not count.
_Avoid_: GP time, session

**Reminder**:
A push notification announcing a Grand Prix and its Race start, three days before its race day.
_Avoid_: Alert, notification (alone)

**Subscription**:
A device asking for Reminders; Formulix has no accounts, so a device subscribes, not a person.
_Avoid_: Subscriber, registration, opt-in

## Relationships

- A **Driver** has one set of **Figures**, covering all the teams they raced for
- A **World title** belongs to exactly one season; the current season's leader has none yet
- A **World title** is a final **Drivers' standing** in first place
- A **Drivers' standing** goes with the **Team** the driver ended the season with: Gasly's 2019 is Toro Rosso's, though he started it at Red Bull
- A **Team** counts every **Constructors' title** won under any of its names: Tyrrell's 1971 and Brawn's 2009 are Mercedes' too
- A **Circuit** hosts Grands Prix, under one name or several (Imola hosted the Italian, San Marino and Emilia Romagna Grands Prix)
- A Grand Prix has one winner, or several when drivers shared the winning car in the 1950s, and one **Pole position**, unknown when drivers shared the car first on the grid
- A **Subscription** receives one **Reminder** per Grand Prix, at 10 am in its device's time zone, three days before the race day as that time zone sees it: on Thursday for a race on Sunday
- A **Reminder** gives the **Race start** in the time zone of the device showing it

## Example dialogue

> **Dev:** "Hadjar crashed on the formation lap in Australia: is it a **GP start**?"
> **Domain expert:** "Formula1.com says no, but race results record it as a retirement, and we count from race results, so it is one."
> **Dev:** "A new circuit is on the latest calendar but has not held its Grand Prix yet: is it an **Active circuit**?"
> **Domain expert:** "Yes, being on the latest calendar is enough; it simply has no Grand Prix to its name yet."
> **Dev:** "The Las Vegas Grand Prix starts on Saturday at 8 pm there, on Sunday at 5 am in Paris: when does a device in Paris get its **Reminder**?"
> **Domain expert:** "On Thursday at 10 am, Paris time, its race day being Sunday; a device in Las Vegas gets it on Wednesday at 10 am, its race day being Saturday."

## Flagged ambiguities

- "GP participation" was used for **GP starts** while some sources count entries: resolved, only **GP starts** are counted.
- "Pole" means the fastest qualifier for some sources and the driver starting first for others, who differ after a grid penalty: resolved, a **Pole position** is taken from the starting grid.
- "Constructor", as race results use it, splits a **Team** at each change of name and gathers unrelated teams under one name (Team Lotus and the Enstone Lotus): resolved, a Grand Prix win goes to the **Team** that raced under that name that season, and to none when Formulix does not follow it.
- A team's "world championships" counted only the titles won under its current name: resolved, a **Team** counts every **Constructors' title** won under any of its names, and a **World title** is only ever a driver's.
- "Three days before the Grand Prix" meant either 72 hours before the **Race start** or three days before the race day: resolved, a **Reminder** comes three days before the race day, at 10 am in the device's time zone, so that it never falls in the night.
