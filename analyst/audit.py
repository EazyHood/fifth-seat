"""Match a complete next-game lineup independently of the browser implementation.

Try the sample's alternatives with python audit.py ../example.json --sweep
or a completed game with python audit.py my-plan.json --remove name other.
"""
import argparse
import json
from copy import deepcopy
from itertools import combinations
from pathlib import Path

from session import ACTIONS, CODES, NAMES, check, require


def roster(book, removed):
    past, pool, _ = check(book)
    require(not (set(removed) - pool.keys()) and not (past & set(removed)),
            'Stress only available options.')
    require(len(set(removed)) == len(removed), 'Repeated removal.')
    available = pool.keys() - past - set(removed)
    return {f'{name} {NAMES[j]}': {key for key in available if role in pool[key][i]}
            for i, name in enumerate(book['teams']) for j, role in enumerate(CODES)}


def cover(graph):
    """Unit-capacity flow with explicit residual edges, one path per filled seat."""
    source, sink = ('source', 0), ('sink', 0)
    residual = {source: set(), sink: set()}

    def link(a, b):
        residual.setdefault(a, set()).add(b)
        residual.setdefault(b, set())

    for seat, choices in graph.items():
        link(source, ('role', seat))
        for name in choices:
            link(('role', seat), ('name', name))
            link(('name', name), sink)
    while True:
        trace: dict[tuple, tuple | None] = {source: None}
        queue = [source]
        for node in queue:
            for dest in sorted(residual[node]):
                if dest not in trace:
                    trace[dest] = node
                    queue.append(dest)
            if sink in trace:
                break
        if sink not in trace:
            break
        here = sink
        while here != source:
            prior = trace[here]
            residual[prior].remove(here)
            residual[here].add(prior)
            here = prior
    return {key: name for kind, name in residual[sink]
            for k, key in residual[(kind, name)] if k == 'role'}


def explain(graph):
    """Literal set unions, including cross-team bottlenecks. Intended as an oracle."""
    seats = list(graph)
    best = None
    for n in range(1, len(graph) + 1):
        for subset in combinations(seats, n):
            choices = set.union(*(graph[k] for k in subset))
            diff = len(choices) - n
            if best is None or diff < best['slack']:
                best = {'slack': diff, 'seats': list(subset), 'names': sorted(choices)}
    return best


def audit(book, removed=()):
    _, _, score = check(book)
    require(len(book['games'][-1]['moves']) == len(ACTIONS), 'Finish all 20 decisions first.')
    require(len(book['games']) < book['best'] and max(score) <= book['best'] // 2,
            'There is no possible next game.')
    graph = roster(book, removed)
    match = cover(graph)
    limit = explain(graph)
    if min(0, limit['slack']) != len(match) - len(graph):
        raise ArithmeticError('Flow and subset certificates disagree.')
    return {'covered': len(match), 'listed': sum(map(bool, graph.values())),
            'assignment': dict(sorted(match.items())), 'limit': limit}


def alternatives(book: dict) -> list[tuple[str, dict]]:
    past, names, _ = check(book)
    match = book['games'][-1]
    require(len(match['moves']) == 19, 'Leave the very last pick open to compare.')
    ready = []
    for name in sorted(names.keys() - past - set(match['moves'])):
        trial = deepcopy(book)
        trial['games'][-1]['moves'].append(name)
        try:
            check(trial)
        except ValueError:
            continue
        ready.append((name, trial))
    require(ready, 'No final pick fits the current locks.')
    return ready


def sweep(book):
    """Measure the spreadsheet shortcut on all zero, one and two removals per branch."""
    rows = {}
    for name, trial in alternatives(book):
        graph = roster(trial, ())
        names = sorted(set.union(*graph.values()))
        tests = {}
        for n in range(3):
            passed = possible = false_safe = 0
            for excluded in combinations(names, n):
                open_graph = {k: v.difference(excluded) for k, v in graph.items()}
                complete = len(cover(open_graph)) == len(open_graph)
                passed += 1
                possible += int(complete)
                false_safe += int(all(open_graph.values()) and not complete)
            tests[n] = {'cases': passed, 'complete': possible, 'false_safe': false_safe}
        rows[name] = {'summary': audit(trial), 'stress': tests}
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('plan', type=Path)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--sweep', action='store_true')
    mode.add_argument('--remove', nargs='+', default=[])
    args = parser.parse_args()
    try:
        book = json.loads(args.plan.read_text(encoding='utf-8-sig'))
        evidence = sweep(book) if args.sweep else audit(book, args.remove)
    except (ValueError, KeyError, TypeError, OSError) as error:
        raise SystemExit(f'Cannot audit this plan. {error}') from error
    print(json.dumps(evidence, indent=2))


if __name__ == '__main__':
    main()
