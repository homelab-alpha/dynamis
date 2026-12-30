"""Tests of the names of the models. Run: npm run test:integration."""

from __future__ import annotations

import unittest

from load import load

models = load("models")
SOLIDFLEX = "CMS-SF2000"


class ModelsTest(unittest.TestCase):
    """The model of the main unit and of the battery packs."""

    def test_main_unit(self) -> None:
        """A model that is not known shows its own code."""
        self.assertEqual("SolidFlex 2000", models.model_name(SOLIDFLEX))
        self.assertEqual("OTHER", models.model_name("OTHER"))

    def test_packs(self) -> None:
        """The total capacity tells the model, for each number of packs."""
        for count in range(1, 6):
            for size, model in ((1.792, "SFA1800"), (1.796, "SFA1800"), (2.0096, "PFA2000")):
                for digits in (1, 2, 3):
                    capacity = round(1.792 + count * size, digits)
                    with self.subTest(count=count, capacity=capacity):
                        self.assertEqual(model, models.pack_model(SOLIDFLEX, capacity, count))

    def test_packs_that_differ(self) -> None:
        """A mix of packs has no model, because the battery does not tell which pack is which."""
        for count in range(2, 6):
            for other in range(1, count):
                capacity = round(1.792 + (count - other) * 1.792 + other * 2.0096, 2)
                with self.subTest(count=count, other=other):
                    self.assertEqual("Battery Pack", models.pack_model(SOLIDFLEX, capacity, count))

    def test_not_known(self) -> None:
        """Another main unit gives a general name. Without a fact there is no name, so the last one stays."""
        for code, capacity in ((SOLIDFLEX, None), (None, 5.38), (None, None)):
            self.assertIsNone(models.pack_model(code, capacity, 2))
        for code, capacity in ((SOLIDFLEX, 0), (SOLIDFLEX, "?"), ("OTHER", 5.38)):
            with self.subTest(code=code, capacity=capacity):
                self.assertEqual("Battery Pack", models.pack_model(code, capacity, 2))


if __name__ == "__main__":
    unittest.main()
