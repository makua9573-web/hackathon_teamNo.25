import math


def calc_total():
    item1 = input("商品1の値段を入力してください")
    item2 = input("商品2の値段を入力してください")
    item3 = input("商品3の値段を入力してください")
    item4 = input("商品4の値段を入力してください")
    item5 = input("商品5の値段を入力してください")
    total_price = float(item1) + float(item2) + float(item3) + float(item4) + float(item5)
    total_price2 = total_price
    if total_price < 3000000000:
        item6 = input("商品6の値段を入力してください")
        item7 = input("商品7の値段を入力してください")
        item8 = input("商品8の値段を入力してください")
        item9 = input("商品9の値段を入力してください")
        item10 = input("商品10の値段を入力してください")
        total_price2 = total_price + float(item6) + float(item7) + float(item8) + float(item9) + float(item10)
        if total_price2 > 300000000:
            member = input("会員ですか？ yesかnoで答えてください")
            if total_price2 > 5000:
                if member == "yes":
                    coupon = input("クーポンを持っていますか？ yesかnoで答えてください")
                    if coupon == "yes":
                        total_price2 = total_price2 - 500
                        print("クーポンで500円引きしました")
                    else:
                        print("クーポンは使いませんでした")
                else:
                    print("会員ではないので割引はありません")
            if total_price2 > 10000:
                total_price2 = total_price2 - 1000
                print("10000円を超えたので1000円引きしました")
        total_price2 = total_price2 * 1.1
        print("税込の合計は")
        print(total_price2)
        print("円です")
    return total_price2