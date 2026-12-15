COUPON_DISCOUNT = 500
BULK_DISCOUNT_THRESHOLD = 10000
BULK_DISCOUNT = 1000
TAX_RATE = 1.1


def read_prices(item_count):
    """指定された個数だけ商品価格を入力して合計金額を返す。"""
    total = 0.0
    for index in range(1, item_count + 1):
        price_text = input(f"商品{index}の値段を入力してください: ")
        total += float(price_text)
    return total


def apply_coupon_discount(price, is_member, has_coupon):
    """会員かつクーポン所持の場合に割引後の金額を返す。"""
    if not is_member:
        return price
    if not has_coupon:
        return price
    return price - COUPON_DISCOUNT


def apply_bulk_discount(price):
    """合計が基準額を超える場合にまとめ買い割引後の金額を返す。"""
    if price > BULK_DISCOUNT_THRESHOLD:
        return price - BULK_DISCOUNT
    return price


def calculate_tax_included_total(prices, is_member, has_coupon):
    """割引と消費税を適用した最終的な合計金額を返す。"""
    subtotal = sum(prices)
    discounted = apply_coupon_discount(subtotal, is_member, has_coupon)
    discounted = apply_bulk_discount(discounted)
    return discounted * TAX_RATE
