# bbgm moneyball

a local dashboard for [basketball gm](https://basketball-gm.com) leagues that finds players that work within your system or sleepers, so you can sign and draft the underrated ones

## why OVR is wrong

the OVR you see in game barely counts some ratings that the actual game sim leans on hard:

- `reb` is 0.01 of OVR but drives every rebound in the sim
- `fg` is 0.01 of OVR but is a big part of every 2 point make
- `endu` isnt really in OVR but fatigue scales everything a player does

so two guys with the same OVR can be very different players once the games actually get simmed. the build of a player matters a lot more than their raw calculated OVR.

## the formula

`apps/sidecar/app/value.py`

first it turns the raw ratings into the same composite ratings the sim uses (shooting at rim, passing, rebounding, defense, etc), copied straight from the bbgm source. then:

```
true value = (offense + defense + rebounding) * durability - foul penalty
```

everything is roughly points per 100 possessions:

- offense → expected points per shot from their shot mix (3s, midrange, rim, post) times how many shots they take, plus passing and free throws, minus turnovers
- defense → shots they take away from the other team, plus steals and blocks
- rebounding → defensive and offensive boards, each worth a different amount of points
- durability → endurance times an age curve (ramps up to 22, flat to 30, drops after), floored at 0.6
- foul penalty → guys who foul a lot lose value

the delta between true value and OVR is the mispricing. big positive delta = underrated.

all 12 weights are editable on `/settings` and it recomputes everyone when you save.

## what else it does

- `/players` and `/teams` → everyone ranked by true value vs OVR
- `/free-agents` → value vs contract, so the bargains stick out
- `/draft` → projects every prospect forward with bbgm's own age curves and shows their peak
- `/lineups` → pick 5 guys and get the same synergy score the sim calculates
- `/archetypes` → tags players as 3&D wing, stretch 4, rim protector and so on

## run it

needs node 20+, pnpm, python 3.12 and [uv](https://docs.astral.sh/uv/).

```bash
make install   # js + python deps
make migrate   # creates data/league.db
make dev       # web on :3000, sidecar on :8787
```

open `http://localhost:3000/import` and drop in your league export (`.json` or `.json.gz`), or paste a dropbox link. everything else fills in after that.

`make test` runs the tests.

## how its built

- `apps/web` → next.js + tailwind + drizzle on sqlite, all the pages and the import
- `apps/sidecar` → fastapi + numpy, does the math (value, archetypes, synergy, draft projection)
