import ast

DEF_PREFIX_LENGTH = 4
INDENT_UNIT_SPACES = 4
MEDIUM_FUNCTION_LINE_THRESHOLD = 31
HIGH_FUNCTION_LINE_THRESHOLD = 51
DEEP_NESTING_THRESHOLD = 4
REPEATED_NUMBER_THRESHOLD = 2
PRIORITY_HIGH = "高"
PRIORITY_MEDIUM = "中"
PRIORITY_LOW = "低"
PRIORITY_RANKS = (PRIORITY_HIGH, PRIORITY_MEDIUM, PRIORITY_LOW)
EXCLUDED_NUMBERS = (0, 1, -1)


def get_indent_spaces(line):
    """行頭の半角スペース数を返す。"""
    return len(line) - len(line.lstrip(" "))


def find_functions(lines):
    """コード行の一覧からdef行の位置と関数名を抽出して返す。"""
    functions = []
    for line_index, line in enumerate(lines):
        stripped_line = line.strip()
        if stripped_line.startswith("def ") and "(" in stripped_line:
            end_of_name = stripped_line.index("(")
            function_name = stripped_line[DEF_PREFIX_LENGTH:end_of_name].strip()
            functions.append((line_index, function_name))
    return functions


def find_definition_end_line(lines, start_line):
    """複数行にまたがるdef定義の終わり（): の行）のインデックスを返す。"""
    paren_depth = 0
    for line_index in range(start_line, len(lines)):
        line = lines[line_index]
        paren_depth += line.count("(") - line.count(")")
        if paren_depth <= 0 and ":" in line:
            return line_index
    return start_line


def find_function_end_line(lines, definition_end_line, definition_indent):
    """インデントが関数定義と同じ位置まで戻った行の手前を終了位置として返す。"""
    last_body_line = definition_end_line + 1
    for line_index in range(definition_end_line + 1, len(lines)):
        line = lines[line_index]
        stripped_line = line.strip()
        if not stripped_line:
            continue
        indent_spaces = get_indent_spaces(line)
        if stripped_line.startswith("#") and indent_spaces <= definition_indent:
            continue
        if indent_spaces <= definition_indent:
            return last_body_line
        last_body_line = line_index + 1
    return last_body_line


def get_function_ranges(lines):
    """各関数の開始行・終了行・定義末尾行・関数名の組を一覧で返す。"""
    ranges = []
    for start_line, function_name in find_functions(lines):
        definition_end_line = find_definition_end_line(lines, start_line)
        definition_indent = get_indent_spaces(lines[start_line])
        end_line = find_function_end_line(
            lines, definition_end_line, definition_indent
        )
        ranges.append((start_line, end_line, definition_end_line, function_name))
    return ranges


def find_enclosing_function_name(line_number, function_ranges):
    """1始まりの行番号を含む関数名を返す。関数外なら'-'を返す。"""
    target_index = line_number - 1
    for start_line, end_line, _, function_name in reversed(function_ranges):
        if start_line <= target_index < end_line:
            return function_name
    return "-"


def build_result(kind, line_number, function_name, reason, action, priority):
    """検知結果の1件分を表す辞書を作成して返す。"""
    return {
        "種類": kind,
        "場所": line_number,
        "関数名": function_name,
        "なぜ問題か": reason,
        "人間がやること": action,
        "優先度": priority,
    }


def parse_syntax_tree(lines):
    """コード行の配列を構文木に解析して返す。構文エラー時はNoneを返す。"""
    try:
        return ast.parse("".join(lines))
    except SyntaxError:
        return None


def has_explanation(lines, start_line, definition_end_line):
    """定義終了の次行にdocstringがあるか、def行の直前にコメントがあるかを判定する。"""
    if definition_end_line + 1 < len(lines):
        next_line = lines[definition_end_line + 1].strip()
        if next_line.startswith('"""') or next_line.startswith("'''"):
            return True
    return start_line > 0 and lines[start_line - 1].strip().startswith("#")


def check_no_explanation(lines):
    """docstringも直前コメントもない説明のない関数を検知する。"""
    results = []
    for start_line, _, definition_end_line, function_name in get_function_ranges(lines):
        if has_explanation(lines, start_line, definition_end_line):
            continue

        result = build_result(
            kind="説明のない関数",
            line_number=start_line + 1,
            function_name=function_name,
            reason="何をする関数か読めない",
            action="何をする関数か自分の言葉で説明を書く",
            priority=PRIORITY_MEDIUM,
        )
        results.append(result)
    return results


def check_long_function(lines):
    """空行を除いた行数が31行以上の長すぎる関数を検知する。"""
    results = []
    for start_line, end_line, _, function_name in get_function_ranges(lines):
        line_count = sum(
            1 for line in lines[start_line:end_line] if line.strip()
        )
        if line_count >= HIGH_FUNCTION_LINE_THRESHOLD:
            priority = PRIORITY_HIGH
        elif line_count >= MEDIUM_FUNCTION_LINE_THRESHOLD:
            priority = PRIORITY_MEDIUM
        else:
            continue

        result = build_result(
            kind="長すぎる関数",
            line_number=start_line + 1,
            function_name=function_name,
            reason=f"{line_count}行あり、全体の流れが追いにくい",
            action="役割ごとに小さな関数へ分ける",
            priority=priority,
        )
        results.append(result)
    return results


def measure_max_nesting(lines, start_line, end_line, definition_indent):
    """def行を基準とした相対インデント段数の最大値と該当行番号（0始まり）を返す。"""
    max_depth = 0
    deepest_line = start_line
    for line_index in range(start_line, end_line):
        line = lines[line_index]
        if not line.strip():
            continue
        relative_indent = max(0, get_indent_spaces(line) - definition_indent)
        depth = relative_indent // INDENT_UNIT_SPACES
        if depth > max_depth:
            max_depth = depth
            deepest_line = line_index
    return max_depth, deepest_line


def check_deep_nesting(lines):
    """def行を基準に4段以上の深いネストを持つ関数を検知する。"""
    results = []
    for start_line, end_line, _, function_name in get_function_ranges(lines):
        definition_indent = get_indent_spaces(lines[start_line])
        max_depth, deepest_line = measure_max_nesting(
            lines, start_line, end_line, definition_indent
        )
        if max_depth < DEEP_NESTING_THRESHOLD:
            continue

        result = build_result(
            kind="深いネスト",
            line_number=deepest_line + 1,
            function_name=function_name,
            reason=f"最大{max_depth}段まで深くなり、条件の組み合わせが追いにくい",
            action="条件を分ける、早めにreturnするなどして浅くする",
            priority=PRIORITY_HIGH,
        )
        results.append(result)
    return results


def extract_number_value(node):
    """構文木ノードが数値リテラル（負数を含む）ならその値を返し、それ以外はNoneを返す。"""
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
            return node.value
        return None
    if isinstance(node, ast.UnaryOp) and isinstance(node.op, ast.USub):
        inner_value = extract_number_value(node.operand)
        if inner_value is not None:
            return -inner_value
    return None


def is_named_number_assignment(node):
    """名前を付けて数値を直接代入している文かどうかを判定する。"""
    if isinstance(node, ast.Assign) and len(node.targets) == 1:
        is_name_target = isinstance(node.targets[0], ast.Name)
        return is_name_target and extract_number_value(node.value) is not None
    if isinstance(node, ast.AnnAssign) and node.value is not None:
        is_name_target = isinstance(node.target, ast.Name)
        return is_name_target and extract_number_value(node.value) is not None
    return False


def collect_magic_numbers(node, occurrences):
    """構文木を再帰的にたどり、埋め込み数字の出現行を数値ごとに集める。"""
    if is_named_number_assignment(node):
        return

    number_value = extract_number_value(node)
    if number_value is not None:
        if number_value not in EXCLUDED_NUMBERS:
            occurrences.setdefault(number_value, []).append(node.lineno)
        return

    for child in ast.iter_child_nodes(node):
        collect_magic_numbers(child, occurrences)


def check_magic_numbers(lines):
    """計算や条件に直接埋め込まれた数字（0、1、-1と名前付き代入を除く）を検知する。"""
    syntax_tree = parse_syntax_tree(lines)
    if syntax_tree is None:
        return []

    occurrences = {}
    collect_magic_numbers(syntax_tree, occurrences)
    function_ranges = get_function_ranges(lines)
    results = []
    for number_value, line_numbers in occurrences.items():
        count = len(line_numbers)
        first_line = line_numbers[0]
        priority = (
            PRIORITY_HIGH if count >= REPEATED_NUMBER_THRESHOLD else PRIORITY_MEDIUM
        )
        result = build_result(
            kind="数字の埋め込み",
            line_number=first_line,
            function_name=find_enclosing_function_name(first_line, function_ranges),
            reason=f"数字「{number_value}」が{count}回直接書かれており、意図が分かりにくい",
            action="数字に名前を付けて、意味が分かるようにする",
            priority=priority,
        )
        results.append(result)
    return results


def extract_import_aliases(node):
    """import文またはfrom-import文のASTノードから行番号と束縛名の組を返す。"""
    if isinstance(node, ast.Import):
        return [
            (node.lineno, alias.asname or alias.name.split(".")[0])
            for alias in node.names
        ]
    if isinstance(node, ast.ImportFrom) and node.module != "__future__":
        return [
            (node.lineno, alias.asname or alias.name)
            for alias in node.names
            if alias.name != "*"
        ]
    return []


def collect_imported_names(syntax_tree):
    """構文木からimportされた名前と行番号の一覧を抽出して返す。"""
    imported = []
    for node in ast.walk(syntax_tree):
        imported.extend(extract_import_aliases(node))
    return imported


def collect_used_names(syntax_tree):
    """構文木から参照されている変数名・モジュール名の一覧を返す。"""
    used_names = set()
    for node in ast.walk(syntax_tree):
        if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load):
            used_names.add(node.id)
    return used_names


def check_unused_imports(lines):
    """ファイルの他の場所で使われていないimportを検知する。"""
    syntax_tree = parse_syntax_tree(lines)
    if syntax_tree is None:
        return []

    used_names = collect_used_names(syntax_tree)
    function_ranges = get_function_ranges(lines)
    results = []
    for line_number, imported_name in collect_imported_names(syntax_tree):
        if imported_name in used_names:
            continue

        result = build_result(
            kind="使われていないimport",
            line_number=line_number,
            function_name=find_enclosing_function_name(line_number, function_ranges),
            reason=f"importした「{imported_name}」がファイル内で使われていない",
            action="使っていないimportを消す",
            priority=PRIORITY_LOW,
        )
        results.append(result)
    return results


def run_checks(lines):
    """すべての検知を実行し、優先度順・行番号順に並べた結果一覧を返す。"""
    results = []
    results.extend(check_no_explanation(lines))
    results.extend(check_long_function(lines))
    results.extend(check_deep_nesting(lines))
    results.extend(check_magic_numbers(lines))
    results.extend(check_unused_imports(lines))
    results.sort(
        key=lambda item: (PRIORITY_RANKS.index(item["優先度"]), item["場所"])
    )
    return results
