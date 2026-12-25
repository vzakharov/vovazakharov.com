"""Check the thin-string articulation on exposed clean arpeggios."""

import unittest

import numpy as np

from offline.touch import open_string, top_response


class TestTriplet(unittest.TestCase):
    def setUp(self):
        self.notes = np.array(
            [
                (0.0, 0.6, 60, 90),
                (0.33, 0.93, 64, 104),
                (0.66, 1.26, 60, 80),
                (0.99, 1.59, 59, 92),
                (1.32, 1.92, 64, 90),
                (1.65, 2.25, 60, 92),
                (1.98, 2.58, 59, 90),
            ]
        )

    def test_change_string_with_accent(self):
        self.assertEqual(open_string(self.notes, 1), (False, 1))
        self.assertEqual(open_string(self.notes, 4), (True, 1))
        q = np.array([0.0, 0.06, 0.15, 0.3])
        self.assertTrue(np.all(top_response(q, 1, False) < top_response(q, 2, False)))
        self.assertTrue(np.all(top_response(q, 3, True) > top_response(q, 3, False)))
        self.notes[1, 3] = 86
        self.assertEqual(open_string(self.notes, 1), (False, 0.5))
        self.notes[1, 3] = 82
        self.assertIsNone(open_string(self.notes, 1))

    def test_other_voicings_and_rhythms(self):
        self.assertIsNone(open_string(self.notes[:3], 1))
        self.assertIsNone(open_string(self.notes[1:], 0))
        self.notes[2, 2] = 62
        self.assertIsNone(open_string(self.notes, 1))
        self.notes[4, 0] += 0.1
        self.assertIsNone(open_string(self.notes, 4))
