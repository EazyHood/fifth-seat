"""Exercises for the coach and independent flow checks, runnable in PyCharm."""
import json
import unittest
import io
import tempfile
from contextlib import redirect_stdout
from pathlib import Path
from unittest.mock import patch
from itertools import product

from audit import alternatives, audit, cover, explain, main, roster, sweep
from make_case import ROOT, exercise
from prove_drill import practices
import revisions
from session import check, codes, label, locked_roles, normalize, read_csv


class Series(unittest.TestCase):
    def setUp(self):
        self.plan = exercise()
        self.branches: dict[str, dict] = dict(alternatives(self.plan))

    def test_fixture_published(self):
        data = (ROOT / 'docs/example.js').read_text(encoding='utf-8')
        self.assertEqual(self.plan, json.loads(data.split(' = ')[1].strip(';\n')))
        self.assertEqual(self.plan, json.loads((ROOT / 'example.json').read_text(encoding='utf-8')))

    def test_risk(self):
        self.assertEqual({'Reed', 'Vale'}, set(self.branches))
        fit = audit(self.branches['Vale'])
        self.assertEqual((fit['listed'], fit['covered']), (10, 9))
        self.assertEqual(fit['limit'], {'slack': -1, 'seats': ['Harbor Top', 'Harbor Support'],
                                       'names': ['Cairn']})

    def test_repair_is_fragile(self):
        safe = self.branches['Reed']
        self.assertEqual(audit(safe)['covered'], 10)
        self.assertEqual(audit(safe, ['Vale'])['covered'], 9)
        self.assertEqual(audit(safe, ['Cairn'])['covered'], 9)
        self.assertEqual(audit(safe, ['Cairn', 'Vale'])['covered'], 8)
        self.assertEqual(audit(safe, ['Coral'])['covered'], 10)

    def test_removals(self):
        tests = sweep(self.plan)
        self.assertEqual(tests['Reed']['stress'][1], {'cases': 23, 'complete': 21, 'false_safe': 1})
        self.assertEqual(tests['Vale']['stress'][2]['false_safe'], 231)
        self.assertEqual(tests['Reed']['stress'][2]['false_safe'], 21)

    def test_practice_one_flex(self):
        reed = list(practices(self.branches['Reed']))
        self.assertEqual(len(reed), 9)
        self.assertIn(('Harbor Support', 'Kite', 23), reed)
        self.assertEqual(len(list(practices(self.branches['Vale']))), 20)

    def test_known_bans_return(self):
        self.assertIn('Cairn', self.plan['games'][-1]['moves'])
        self.assertIn('Cairn', roster(self.branches['Reed'], ())['Harbor Support'])
        self.assertNotIn('Reed', roster(self.branches['Reed'], ())['Harbor Mid'])

    def test_side_not_pick_order(self):
        for g in self.plan['games']:
            g['blue'] ^= 1
        self.assertEqual(check(self.plan)[-1], [1, 2])
        self.assertEqual(audit(dict(alternatives(self.plan))['Vale'])['covered'], 9)

    def test_reject_pick_across_teams(self):
        self.plan['games'][-1]['moves'][6] = 'Anchor'
        with self.assertRaisesRegex(ValueError, 'Unavailable'):
            check(self.plan)

    def test_ban_pass_only(self):
        self.plan['games'][-1]['moves'][0] = None
        check(self.plan)
        self.plan['games'][-1]['moves'][6] = None
        with self.assertRaisesRegex(ValueError, 'cannot be passed'):
            check(self.plan)

    def test_overlaps(self):
        self.assertTrue(locked_roles(['TJ', 'T']))
        self.assertFalse(locked_roles(['TB', 'BT', 'B']))
        self.plan['games'][-1]['moves'].append('Kite')
        with self.assertRaisesRegex(ValueError, 'Unplaceable'):
            check(self.plan)

    def test_next_requires_a_game(self):
        with self.assertRaises(ValueError):
            audit(self.plan)
        with self.assertRaises(ValueError):
            alternatives(self.branches['Reed'])
        done = self.branches['Reed']
        done['games'][-1]['winner'] = 1
        with self.assertRaises(ValueError):
            audit(done)
        done['games'].append(dict(blue=0, first=1, moves=[], winner=None))
        with self.assertRaisesRegex(ValueError, 'over'):
            check(done)

    def test_unknown_and_duplicate_removals(self):
        for bad in (['Echo'], ['Harbor'], ['Cairn', 'Cairn']):
            with self.assertRaises(ValueError):
                audit(self.branches['Vale'], bad)

    def test_csv(self):
        self.assertEqual(read_csv('champion,home,away\nN,JT,'), [['N', 'TJ', '']])
        self.assertEqual(codes('JTB'), 'TJB')
        for text in ('TJJ', '-', 'JT M', 'U', 0):
            with self.assertRaises(ValueError):
                codes(text)
        for text in ('', ' ', 'Outside ', '=1+2', 'a\nb', '\tA', 'z' * 32):
            with self.assertRaises(ValueError):
                label(text)
        with self.assertRaisesRegex(ValueError, 'Duplicate'):
            normalize([['Lime', 'S', ''], ['lime', '', 'J']])

    def test_invalid_metadata(self):
        for field, val in [('teams', ['Same', 'same']), ('best', 1), ('v', True)]:
            with self.assertRaises(ValueError):
                check({**self.plan, field: val})
        self.plan['games'][-1]['blue'] = True
        with self.assertRaises(ValueError):
            check(self.plan)

    def test_cli(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder, 'rehearsal.json')
            path.write_text(json.dumps(self.branches['Reed']), encoding='utf-8-sig')
            stream = io.StringIO()
            with patch('sys.argv', ['audit', str(path), '--remove', 'Vale']), redirect_stdout(stream):
                main()
            self.assertEqual(json.loads(stream.getvalue())['covered'], 9)
            with patch('sys.argv', ['audit', str(path), '--sweep']):
                with self.assertRaisesRegex(SystemExit, 'last pick'):
                    main()
            path.write_text('{"games": 4}', encoding='utf-8')
            with patch('sys.argv', ['audit', str(path)]):
                with self.assertRaisesRegex(SystemExit, 'Cannot audit'):
                    main()

    def test_corrupt_certificate(self):
        with patch('audit.cover', return_value={}):
            with self.assertRaisesRegex(ArithmeticError, 'certificates disagree'):
                audit(self.branches['Reed'])

    def test_cache_revision_roundtrip(self):
        with tempfile.TemporaryDirectory() as folder, patch.object(revisions, 'ROOT', Path(folder)):
            dest = Path(folder)
            for name in ['index.html', 'desk.js', 'app.js', 'pins.js', 'example.js', 'desk.css']:
                (dest / name).write_bytes((ROOT / 'docs' / name).read_bytes())
            page = dest / 'index.html'
            original = page.read_bytes()
            revisions.refresh()
            self.assertEqual(page.read_bytes(), original)
            (dest / 'app.js').write_bytes(b'// test change')
            revisions.refresh()
            self.assertNotEqual(page.read_bytes(), original)
            page.write_bytes(original + original)
            with self.assertRaisesRegex(ValueError, 'one reference'):
                revisions.refresh()

    def test_capacity(self):
        # Literal graph for every one of the 512 possible 3-by-3 bipartite graphs.
        for bits in range(1 << 9):
            graph = {p: {n for n in 'ABC' if bits & (1 << (3 * p + 'ABC'.index(n)))}
                     for p in range(3)}
            witness = cover(graph)
            optimum = max(len({v for v in trial if v is not None})
                          for trial in product(*(choices | {None} for choices in graph.values())))
            self.assertEqual(optimum, len(witness))
            self.assertEqual(optimum, 3 + min(0, explain(graph)['slack']))
            self.assertEqual(len(set(witness.values())), len(witness))
            self.assertTrue(all(name in graph[key] for key, name in witness.items()))


if __name__ == '__main__':
    unittest.main()
