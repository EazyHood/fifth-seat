# The two times a green check lied

*Fifth Seat · JetBrains workflow case study · EazyHood*

A coach needs ten different picks. Checking ten spreadsheet cells answers a cheaper question. In our game-four exercise both endings leave all ten cells filled for the decider. If Harbor locks Vale, two players have written down Cairn. We needed the interface to point to those two roles and an independent way to prove it was right.

## Two implementations of the same question

I directed the build around failures a judge could reproduce. OpenAI Codex assisted with both implementations, the tests and presentation. The interactive desk uses JavaScript augmenting paths and a bitset count over seat subsets. The analyst tool uses Python unit-capacity flow and literal set unions. Different representations make a shared implementation error less likely. Both still depend on the same rules and the practice assumptions in the example.

We used **PyCharm Community 2025.2.6.4** in headless mode for development on the Python side. Its project inspection tool ran against [the analyst package](analyst/) with the checked-in [Series profile](.idea/inspectionProfiles/Series.xml). Its unittest runner and coverage helper measured what the tests actually exercised. Codex ran separately. This entry makes no claim of using Air, Junie or a JetBrains AI subscription.

Four things changed as a result.

1. The inspection pass warned that a failed audit could leave an unassigned result. The exit already terminated the program. An explicit `raise SystemExit(...) from error` made the control flow unambiguous. The type checker also exposed an ambiguous predecessor map in the network traversal. Its first value is `None` at the source. Every later entry is a tuple. We annotated that distinction and the fixture types.
2. The coverage pass showed the failure path in the command-line wrapper and the consistency check between flow and the subset proof were poorly exercised. Added cases include malformed input and a deliberately inconsistent certificate. A broken certificate now has to fail the test even if the happy path agrees.
3. Passing analyst tests still left a blind spot. During a full browser run the **Champion pools** screen failed. The lowercase helper was scoped inside the engine while the UI called it directly. We exported the same helper to the UI, added linting, then exercised searches, edits, pastes, save and print behavior plus an entire deciding game using DOM events.
4. Reviewing the completed series revealed that opening a new workbook could read the next game's first-pick and side fields. The new-book dialog and the underlying desk now use distinct inputs. Regression tests also cover undoing a temporary ban after deleting its name and returning to an empty search after opening the pool editor.

## What is measured

| Check | Observed result |
|---|---|
| PyCharm Community build | PC-252.28539.168 |
| Python suite using the PyCharm unittest runner | 18 passed |
| Branch-enabled report over the inspected Python package, including tests | 393 / 434 lines, 168 / 197 branches |
| Last inspection of the analyst logic | Five spelling flags on compact role/order strings and a byte-order mark escape |
| JavaScript ledger and interface | 20 tests including 10,000 randomly generated matching problems |
| Cross-check over both game-four endings | 554 / 554 states agreed on seat count, tightest surplus and the validity of the assignment and witness |

These are reproducible checks of one rule set. They say nothing about the odds of a team winning. The **Reed** line survives 21 of the 23 individual removals. In this practice pool nine different one-role drills protect it against all 23. The coach still has to decide which player can learn that role.

## Repeat it

Open the folder as a PyCharm project, select a Python 3.11 interpreter and use the shared [run configurations](.run/). Run the analyst tests with coverage. Run **Compare Python with the browser engine** with Node on PATH. The [README](README.md#independent-checks) gives the shell equivalents. For headless inspection use the IDE's [command-line inspector](https://www.jetbrains.com/help/pycharm/command-line-code-inspector.html) with the project, the Series profile, an empty report directory and `-d` pointing at `analyst`. Bind the Python interpreter before interpreting the diagnostics.

To inspect the counterexample directly, run `python analyst/audit.py example.json --sweep`. Look at `Vale.summary.limit`. Then run `python analyst/prove_drill.py` and look for the Harbor Support row with Kite. Back in [the desk](https://eazyhood.github.io/fifth-seat/), try **Cairn** and **Vale** together after the drill. Two removals defeat it. That last check keeps the recommendation honest.
