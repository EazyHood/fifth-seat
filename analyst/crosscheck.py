"""Check 554 simultaneous public example states against the browser, without a server."""
import json
import subprocess
from itertools import combinations

from audit import alternatives, cover, explain, roster
from make_case import ROOT, exercise

BROWSER_PROOF = """
const D=require('./docs/desk.js'),FS=require('node:fs');
const choices=D.endings(D.clean(require('./example.json')));
const states=Object.fromEntries(choices.map(x=>[x.name,D.replay(x.plan)]));
const tests=JSON.parse(FS.readFileSync(0,'utf8'));
console.log(JSON.stringify(tests.map(([key,remove])=>{
 const fit=D.next(states[key],remove);
 return [fit.filled,fit.listed,fit.limit.slack,fit.assigned,fit.limit.seats,fit.limit.names];
})));
"""


def verify():
    branches = dict(alternatives(exercise()))
    tests = []
    for name, plan in branches.items():
        available = sorted(set.union(*roster(plan, ()).values()))
        for count in range(3):
            tests.extend((name, out) for out in combinations(available, count))
    result = subprocess.run(['node', '-e', BROWSER_PROOF], cwd=ROOT, check=True,
                            input=json.dumps(tests), capture_output=True, text=True)
    actual = json.loads(result.stdout)
    if len(actual) != len(tests):
        raise ValueError('Missing analyst results.')
    for (name, removed), (count, on_paper, slack, players, subset, neighbors) in zip(tests, actual):
        graph = roster(branches[name], removed)
        reference = cover(graph)
        limit = explain(graph)
        named = [x for x in players if x is not None]
        witness = set.union(*(graph[list(graph)[k]] for k in subset))
        if not (count == len(reference) == len(named) == len(set(named))
                and all(not pick or pick in choices for pick, choices in zip(players, graph.values()))
                and on_paper == sum(map(bool, graph.values()))
                and slack == limit['slack'] == len(witness) - len(subset)
                and sorted(witness) == neighbors):
            raise ValueError(f'Disagreement at {name}, {removed}.')
    print('Both engines agree on', len(tests), 'states including witnesses and assignments.')


if __name__ == '__main__':
    verify()
