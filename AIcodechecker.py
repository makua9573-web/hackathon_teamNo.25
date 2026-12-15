import argparse
import json
import sys

from checker import run_checks

JSON_INDENT_SPACES = 2


def parse_arguments():
    """コマンドライン引数を解析して対象ファイルパスと表示形式を返す。"""
    parser = argparse.ArgumentParser(
        description="Pythonコードの保守を難しくする箇所を点検するツール「Baton」"
    )
    parser.add_argument("target_file", help="点検するPythonファイルのパス")
    parser.add_argument(
        "--json",
        action="store_true",
        help="検知結果の配列をJSON形式で出力する",
    )
    return parser.parse_args()


def read_file_lines(file_path):
    """指定されたファイルをUTF-8で読み込み、行の配列として返す。"""
    with open(file_path, encoding="utf-8") as target_file:
        return target_file.readlines()


def display_results(results, file_path, output_json=False):
    """点検結果を通常の一覧表示またはJSON形式で標準出力に表示する。"""
    if output_json:
        print(json.dumps(results, ensure_ascii=False, indent=JSON_INDENT_SPACES))
        return

    if not results:
        print(f"{file_path}: 検知件数 0件（問題は見つかりませんでした）")
        return

    print(f"{file_path}: 検知件数 {len(results)}件")
    for index, result in enumerate(results, start=1):
        print(
            f"{index}. [優先度: {result['優先度']}] "
            f"{result['種類']} ({result['場所']}行目 / 関数名: {result['関数名']})"
        )
        print(f"   なぜ問題か: {result['なぜ問題か']}")
        print(f"   人間がやること: {result['人間がやること']}")


def main():
    """コマンドラインからファイルを受け取り、点検を実行して結果を表示する。"""
    arguments = parse_arguments()
    try:
        lines = read_file_lines(arguments.target_file)
    except FileNotFoundError:
        print(f"エラー: ファイルが見つかりません: {arguments.target_file}", file=sys.stderr)
        sys.exit(1)

    results = run_checks(lines)
    display_results(results, arguments.target_file, output_json=arguments.json)


if __name__ == "__main__":
    main()
