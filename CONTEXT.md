# Formulix

Formula 1 drivers and teams, from the current grid back through their history, served to the Formulix app.

## Language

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

## Relationships

- A **Driver** has one set of **Figures**, covering all the teams they raced for
- A **World title** belongs to exactly one season; the current season's leader has none yet

## Example dialogue

> **Dev:** "Hadjar crashed on the formation lap in Australia: is it a **GP start**?"
> **Domain expert:** "Formula1.com says no, but race results record it as a retirement, and we count from race results, so it is one."

## Flagged ambiguities

- "GP participation" was used for **GP starts** while some sources count entries: resolved, only **GP starts** are counted.
