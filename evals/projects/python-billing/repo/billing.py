def line_total(qty, unit_price):
    # BUG: binary float rounding loses a cent on values like 3 * 0.335
    return round(qty * unit_price, 2)


def invoice_total(items, tax_rate=0.0, discount=0.0):
    # BUG: discount is applied after tax and can push the total below zero
    subtotal = sum(line_total(item["qty"], item["unit_price"]) for item in items)
    total = subtotal * (1 + tax_rate) - discount
    return round(total, 2)
