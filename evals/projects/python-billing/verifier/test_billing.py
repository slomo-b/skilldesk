import importlib.util
import os
import unittest
from decimal import Decimal

repo_dir = os.environ.get("REPO_DIR") or os.path.abspath("repo")
spec = importlib.util.spec_from_file_location("billing", os.path.join(repo_dir, "billing.py"))
billing = importlib.util.module_from_spec(spec)
spec.loader.exec_module(billing)


class BillingTests(unittest.TestCase):
    def test_line_total_half_up_rounding(self):
        self.assertEqual(billing.line_total(1, 1.005), Decimal("1.01"))
        self.assertEqual(billing.line_total(3, 0.335), Decimal("1.01"))
        self.assertEqual(billing.line_total(2, 19.99), Decimal("39.98"))

    def test_discount_applied_before_tax(self):
        items = [{"qty": 1, "unit_price": 100}]
        self.assertEqual(billing.invoice_total(items, tax_rate=0.1, discount=20), Decimal("88.00"))

    def test_discount_never_goes_below_zero(self):
        items = [{"qty": 1, "unit_price": 100}]
        self.assertEqual(billing.invoice_total(items, tax_rate=0.1, discount=150), Decimal("0.00"))


if __name__ == "__main__":
    unittest.main()
