"""Input rules for a private pre-match workbook. Only standard Python is required."""
import csv
import io
import re

CODES = 'TJMBS'
NAMES = ('Top', 'Jungle', 'Mid', 'Bot', 'Support')
ORDER = ('ababab', 'abbaab', 'baba', 'baab')
ACTIONS = tuple((int(lane == 'b'), phase % 2 == 1)
                for phase, block in enumerate(ORDER) for lane in block)
LABEL = re.compile(r"[a-zA-Z0-9][a-zA-Z0-9 .'_&-]{0,30}\Z")


def require(condition, problem):
    if not condition:
        raise ValueError(problem)


def label(value):
    require(isinstance(value, str) and LABEL.fullmatch(value) and value.strip() == value,
            'Use a short call sign without commas or line breaks.')
    return value


def codes(text):
    require(isinstance(text, str) and len(text) == len(set(text))
            and set(text) <= set(CODES), 'Roles must use T J M B S once each or less.')
    return ''.join(role for role in CODES if role in text)


def normalize(pool):
    """Use short champion aliases. Case matters for lookups. Reject duplicates even if capitalization differs."""
    require(isinstance(pool, list) and 1 <= len(pool) <= 256, 'Expected 1 to 256 rows.')
    rows = {}
    seen = set()
    for row in pool:
        require(isinstance(row, list) and len(row) == 3, 'A row needs name, home, away.')
        key = label(row[0])
        require(key.lower() not in seen, 'Duplicate call sign.')
        seen.add(key.lower())
        rows[key] = (codes(row[1]), codes(row[2]))
    return rows


def read_csv(text):
    """The three-column exchange format is intentionally small enough to review by eye."""
    table = csv.reader(io.StringIO(text.lstrip('\ufeff')), strict=True)
    header = [field.strip().lower() for field in next(table, [])]
    require(header == ['champion', 'home', 'away'], 'Expected champion,home,away.')
    rows = [[field.strip() for field in row] for row in table if row and any(x.strip() for x in row)]
    return [[name, home, away] for name, (home, away) in normalize(rows).items()]


def locked_roles(possible):
    """Can the locks be placed in distinct roles? Track all attainable role sets."""
    states = {frozenset()}
    for roles in possible:
        states = {used | {role} for used in states for role in roles if role not in used}
    return bool(states)


def team(value):
    require(type(value) is int and value in (0, 1), 'Invalid team.')
    return value


def check(book):
    """Replay all shared exclusions, local passes, locks, results and side choices."""
    require(isinstance(book, dict) and type(book.get('v')) is int and book['v'] == 1, 'Unknown format.')
    best = book['best']
    require(type(best) is int and best in (3, 5), 'Expected BO3 or BO5.')
    teams = book['teams']
    require(isinstance(teams, list) and len(teams) == 2
            and label(teams[0]).lower() != label(teams[1]).lower(), 'Need two distinct teams.')
    pool = normalize(book['pool'])
    past = set()
    score = [0, 0]
    games = book['games']
    require(isinstance(games, list) and 0 < len(games) <= best, 'Invalid series length.')
    for index, game in enumerate(games):
        require(max(score) <= best // 2 and isinstance(game, dict), 'The series is over.')
        moves = game['moves']
        require(isinstance(moves, list) and len(moves) <= len(ACTIONS), 'Too many actions.')
        first = team(game['first'])
        team(game['blue'])
        seen = set()
        locked = [[], []]
        for name, (side, pick) in zip(moves, ACTIONS):
            if name is None:
                require(not pick, 'A pick cannot be passed.')
                continue
            require(isinstance(name, str) and name in pool and name not in past and name not in seen,
                    f'Unavailable choice in game {index + 1}.')
            seen.add(name)
            if pick:
                player = first ^ side
                locked[player].append(name)
                past.add(name)
        for side, picks in enumerate(locked):
            require(locked_roles(pool[name][side] for name in picks), f'Unplaceable locks for team {side + 1} in game {index + 1}.')
        winner = game['winner']
        if winner is not None:
            require(len(moves) == len(ACTIONS), 'An incomplete game cannot have a winner.')
            score[team(winner)] += 1
        else:
            require(index == len(games) - 1, 'Only the active game can lack a result.')
    return past, pool, score
