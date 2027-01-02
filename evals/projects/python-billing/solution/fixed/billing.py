from decimal import Decimal, ROUND_HALF_UP

CENT = Decimal("0.01")
ZERO = Decimal("0.00")


def _money(value):
    return Decimal(str(value)).quantize(CENT, rounding=ROUND_HALF_UP)


def line_total(qty, unit_price):
    return _money(Decimal(str(qty)) * Decimal(str(unit_price)))


def invoice_total(items, tax_rate=0.0, discount=0.0):
    subtotal = sum((line_total(item["qty"], item["unit_price"]) for item in items), ZERO)
    discount_amount = min(subtotal, max(ZERO, _money(discount)))
    taxable = subtotal - discount_amount
    tax = _money(taxable * Decimal(str(tax_rate)))
    return _money(taxable + tax)
