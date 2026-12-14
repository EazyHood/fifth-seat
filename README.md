# Fifth Seat

**Can we still field both teams if this series goes to game five?**

[Open the rehearsal](https://eazyhood.github.io/fifth-seat/) · [How it was built in PyCharm](AI_SHOWCASE.md) · [Example workbook](example.json) · [Editable pool](analyst/pool.csv)

A pre-match League of Legends draft workbook for coaches. It follows a best-of-three or best-of-five through every ban, pick and result. It also checks whether the two shrinking champion pools still admit ten distinct picks. All example teams, call signs and practice constraints are fictional.

## Try the hard decision

Harbor trails Summit 1–2. Harbor has the last pick of game four. Both Vale and Reed fit Mid. Assume Harbor levels the score.

1. **Choose Vale.** Every position in the next game has an entry. Click **See proof**. Harbor Top and Support would each need Cairn. There is only one Cairn. Even the best rearrangement fills nine seats.
2. **Compare endings** and preview **Reed**. Vale can now play Top in the next game. The board gives a ten-name assignment. **Test bans** and remove Cairn. The plan fails. Clear the test.
3. **Find a flex**. Rehearse Kite at Harbor Support. This adds exactly one practised role to the workbook. Use it only if the coach accepts that assumption. Remove Cairn again. All ten seats can still be filled. Remove Vale too. Top now has no option. Use **Clear test**.
4. Lock Reed. Record a Harbor win. Give Summit first pick and Harbor blue side. Start game five. Bans from earlier games are available again. Forty picks have retired for both teams.
5. To play out one complete branch, follow the rows below from left to right. Each turn is shown at the top of the board. Select the option, then lock or ban it. Record a Harbor win for a 3–2 finish. This is a scripted exercise, with no outcome prediction.

| Phase | Decisions in order |
|---|---|
| First six bans | Acre, Wisp, Dawn, Brass, Crane, Jet |
| First six picks | Iris, Vale, Cairn, Knot, Fjord, Coral |
| Last four bans | Kite, Grove, Elmwood, Glass |
| Last four picks | Orchid, Vane, Merit, Lime |

Save a branch under **Plans** before rewinding from **Draft log**. Try a different choice. Undo restores the previous line even after the series ends. **Replay example** resets the exercise. The example is also available locally by opening `docs/index.html`. A local server gives consistent browser storage across sessions.

```sh
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

Open [localhost](http://127.0.0.1:8080/). No installation, account, data feed or build step is required for the desk. To rehearse in private, download the repository and use a local copy.

## Bring a scouting sheet

**Champion pools → Paste table** accepts comma-separated or tab-separated text with the header below. `home` and `away` follow the two team names in the book, independent of side or pick priority. Each row stands for a single globally unique champion. Use your own call signs consistently across both teams.

```csv
champion,home,away
Kite,JS,J
Vale,TM,
Cairn,TS,T
```

T is Top, J Jungle, M Mid, B Bot and S Support. Empty cells mean no practised role on that team. The three lines illustrate the format. Use the [63-name exercise](analyst/pool.csv) for a playable series. **New series with table** starts over with the pasted names. **Update current** validates earlier decisions before committing. Pick searches accept partial names and either case. Press `/` to focus search. Use Ctrl/Cmd+Z to undo and Ctrl/Cmd+Shift+Z to redo outside text fields.

- **Plans** keeps up to 18 named lines locally. Local storage can be cleared or unavailable. Export JSON before switching browsers. A saved plan contains locked decisions and the current practice pool. Unlocked previews and trial exclusions are temporary.
- **Export** can download JSON or a plain pool CSV. The print view includes the current projection and trial bans when there is a next-game projection. Strike-through denotes a ban. Treat these files as internal scouting material.
- The page loads scripts, fonts and styles locally. No analytics, storage service, API or game client is involved. A hosted site still receives ordinary page requests. Browser profiles and exported files are visible to anyone with access to them.

## Method

The series is a ledger. Every edit replays it. Starting with the first-pick team as A, turns proceed through `ABABAB` bans, `ABBAAB` picks, `BABA` bans and `BAAB` picks. Passing a ban consumes one turn. Earlier picks retire for both teams. Ban exclusions expire with the game. Side assignment and selection priority can differ. The score stops the series once a side wins two of three or three of five.

Within a game, a flex can move. The desk checks each side's locked picks against its five roles before accepting a move. For the following game it builds a bipartite graph from the ten team-role seats to all remaining practised names. A maximum matching produces one assignment. A second check looks at the union of choices for each of the 1,023 nonempty seat subsets. Its smallest surplus is the number of distinct neighbors minus the number of seats in that subset. A negative value certifies the shortfall by Hall's theorem. A nonnegative value is the number of arbitrary single-name removals the pool can withstand **in combination**, before a failing set of removals exists.

A practice drill adds one edge to this graph. To increase the worst surplus by one, the new role must occur in every tightest subset and the added name in none of their neighborhoods. The desk tries names already practised by that team, verifies the revised surplus, and leaves the decision with the coach. This exposes exactly which assumption has to change.

The result is feasibility under the entered constraints before adversarial drafting. It neither predicts a win nor guarantees that a particular sequence of picks will remain possible. The desk has no knowledge of patch strength, lane synergies, opponent intent or player availability beyond your pool. It is for preparation outside live play. No scouting of real players, Riot assets, GRID data or live integration is used.

## Independent checks

The browser uses augmenting paths and bitsets. The Python verifier builds its own residual flow network, enumerates literal sets and validates the file separately. Python 3.11 uses only its standard library. From the repository root run

```sh
python analyst/audit.py example.json --sweep
python analyst/prove_drill.py
python -m unittest discover -s analyst
node --test check.cjs
python analyst/crosscheck.py
```

The sweep compares both possible last picks, each under zero, one and two removed options. **Both implementations agree on all 554 states**. A false safe means every seat has a name while the joint assignment still fails. All numbers below are exact counts on this exercise. Different ban sets have no assumed probabilities.

| Last pick | Removed | Cases | Complete | False safe |
|---|---:|---:|---:|---:|
| Reed | 0 | 1 | 1 | 0 |
| Reed | 1 | 23 | 21 | 1 |
| Reed | 2 | 253 | 210 | 21 |
| Vale | 0 | 1 | 0 | 1 |
| Vale | 1 | 23 | 0 | 22 |
| Vale | 2 | 253 | 0 | 231 |

On the Reed line there are nine one-role practice changes that protect against any one ban. Kite at Support is one of them. `python analyst/audit.py your-plan.json --remove Cairn Vale` checks a custom line after all twenty decisions when a subsequent game is possible. Supply available names in their original capitalization. `--sweep` expects exactly nineteen decisions and an undecided game.

For the optional DOM and revision tests, use Node 24.15+ in the 24.x line, npm and the lockfile. The development packages never ship to the browser.

```sh
npm ci --ignore-scripts
npm run lint
npm test
```

`python analyst/make_case.py` regenerates the example JSON and its local script. After modifying any web script or stylesheet, run `python analyst/revisions.py` to refresh file hashes in `index.html`. The revision test catches a mixed release.

## Credits and boundaries

Built for the [Cloud9 × JetBrains challenge](https://cloud9.devpost.com/details/submission-specifics), category 2, Modular Draft Organizer. See [Fearless Draft](https://lolesports.com/en-PH/news/fearless-draft-takes-over-2025) and the [2026 NACL primer](https://lolesports.com/news/2026-nacl-spring-split-primer) for the rule context. Use the event's actual rules when setting up a rehearsal.

EazyHood directed the project and the focus on reproducible failures. OpenAI Codex assisted with implementation, testing, writing, visuals and the demonstration. PyCharm Community was used for the Python side. Original software and example data are [MIT licensed](LICENSE). Bundled Archivo, Barlow Condensed and IBM Plex Mono fonts retain their respective [SIL Open Font License notices](docs/fonts/).

Fifth Seat isn’t endorsed by Riot Games and doesn’t reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.
