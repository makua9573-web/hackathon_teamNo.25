# ここでは実際に動かせるコードのみ載せてください
def check_no_explanation(lines):
    results = []
    for i, line in enumerate(lines):
        stripped = line.strip()
        if stripped.startswith("def ") and "(" in stripped:
            name = stripped[4:stripped.index("(")].strip()

            has_docstring = False
            if i + 1 < len(lines):
                next_line = lines[i + 1].strip()
                if next_line.startswith('"""') or next_line.startswith("'''"):
                    has_docstring = True

            has_comment = False
            if i > 0 and lines[i - 1].strip().startswith("#"):
                has_comment = True

            if not has_docstring and not has_comment:
                results.append({
                    "種類": "説明のない関数",
                    "場所": i + 1,
                    "関数名": name,
                    "Why": "何をする関数か読めない",
                    "To do": "何をする関数か自分の言葉で説明を書く",
                    "優先度": "中",
                })
    return results


if __name__ == "__main__":
    with open("sample_bad.py", encoding="utf-8") as f:
        lines = f.readlines()
    for result in check_no_explanation(lines):
        print(result)