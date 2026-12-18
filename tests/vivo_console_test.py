import sys
import unittest
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "blender"))
from vivo_console import levantar_consola


class LevantarConsolaTest(unittest.TestCase):
    def test_lifts_center_and_leaves_distant_vertices_untouched(self):
        pos = np.array([[0, 0, 0], [2, 0, 0]], dtype=np.float32)
        rgb = np.full((2, 3), 0.01, dtype=np.float32)
        out, peso = levantar_consola(pos, rgb, np.zeros(3, dtype=np.float32))
        np.testing.assert_allclose(out[0], [0.016, 0.016, 0.016])
        np.testing.assert_allclose(out[1], rgb[1])
        self.assertEqual(float(peso[0]), 1.0)
        self.assertEqual(float(peso[1]), 0.0)

    def test_fades_the_lift_at_the_boundary(self):
        pos = np.array([[0.64 * 0.8, 0, 0]], dtype=np.float32)
        rgb = np.zeros((1, 3), dtype=np.float32)
        out, peso = levantar_consola(pos, rgb, np.zeros(3, dtype=np.float32))
        self.assertGreater(float(peso[0]), 0)
        self.assertLess(float(peso[0]), 1)
        np.testing.assert_allclose(out[0], np.full(3, 0.006 * peso[0]))


if __name__ == "__main__":
    unittest.main()
