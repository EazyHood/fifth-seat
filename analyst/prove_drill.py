"""Try adding each plausible single practice role using the independent flow engine."""
from audit import alternatives, cover, roster
from make_case import exercise
from session import NAMES


def working(graph):
    return len(cover(graph)) == len(graph)


def count_survivors(graph):
    """How many single-name removals still leave ten distinct picks?"""
    names = set.union(*graph.values())
    return sum(working({role: pool - {n} for role, pool in graph.items()}) for n in names)


def practices(plan):
    graph = roster(plan, ())
    initial_fit = working(graph)
    count = len(set.union(*graph.values()))
    for team in plan['teams']:
        team_seats = [team + ' ' + role for role in NAMES]
        options = set.union(*(graph[s] for s in team_seats))
        for role in team_seats:
            for name in sorted(options - graph[role]):
                grown = {**graph, role: graph[role] | {name}}
                if not working(grown):
                    continue
                left = count_survivors(grown)
                if not initial_fit or left == count:
                    yield role, name, left


def main():
    for last, plan in alternatives(exercise()):
        answers = list(practices(plan))
        print(f'{last} · {len(answers)} possible drills')
        for role, name, survives in answers:
            print(f'  {role:16s}  {name:10s}  {survives} bans leave ten seats')


if __name__ == '__main__':
    main()
