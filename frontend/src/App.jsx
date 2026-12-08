import { useState } from 'react'

// バックエンド完成前のテスト用ダミーデータ
const DUMMY_RESULT = {
  total_count: 3,
  issues: [
    {
      category: "説明のない関数",
      line: 12,
      function_name: "calc_total",
      reason: "何をする関数か読めないため、引き継ぎ時に仕様が分からなくなる",
      action: "何をする関数か自分の言葉で説明（コメントやDocstring）を書く",
      priority: "高"
    },
    {
      category: "エラー処理の丸投げ",
      line: 25,
      function_name: "fetch_data",
      reason: "except: pass になっており、バグが起きても原因に気づけない",
      action: "エラー時にログを出すか、想定するエラーの種類を指定する",
      priority: "中"
    },
    {
      category: "未使用import",
      line: 3,
      function_name: null,
      reason: "使われていないライブラリが残っている",
      action: "不要なimport行を削除する",
      priority: "低"
    }
  ]
}

// 優先度ごとの色設定
const PRIORITY_STYLE = {
  高: "bg-red-100 text-red-700 border-red-300",
  中: "bg-yellow-100 text-yellow-800 border-yellow-300",
  低: "bg-blue-100 text-blue-700 border-blue-300",
}

export default function App() {
  const [code, setCode] = useState("import os\n\ndef calc_total(items):\n    return sum(items)\n")
  const [result, setResult] = useState(null)
  const [checkedTasks, setCheckedTasks] = useState({})

  // チェックボタンを押したときの処理
  const handleAnalyze = async () => {
    // TODO: バックエンド完成後はここを fetch("http://localhost:8000/analyze", ...) に差し替える
    setResult(DUMMY_RESULT)
    setCheckedTasks({})
  }

  // 作業完了チェックボックスの切り替え
  const toggleTask = (index) => {
    setCheckedTasks((prev) => ({ ...prev, [index]: !prev[index] }))
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 p-6">
      <div className="max-w-6xl mx-auto">
        {/* ヘッダー */}
        <header className="mb-6">
          <h1 className="text-2xl font-bold text-slate-900">(仮)投げチェッカー</h1>
          <p className="text-sm text-slate-600 mt-1">
            AI生成Pythonコードの引き継ぎリスクを検知し、人間がやるべき作業をリスト化します
          </p>
        </header>

        {/* メインエリア（左右2分割） */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* 左側：コード入力 */}
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col">
            <label className="text-sm font-semibold text-slate-700 mb-2">
              チェックしたいPythonコード
            </label>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ここにPythonコードを貼り付けてください..."
              className="w-full h-96 p-3 font-mono text-sm bg-slate-900 text-slate-100 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              onClick={handleAnalyze}
              className="mt-4 w-full py-2.5 px-4 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg transition cursor-pointer"
            >
              コードをチェックする
            </button>
          </section>

          {/* 右側：検知結果＆人間作業リスト */}
          <section className="bg-white rounded-xl shadow-sm border border-slate-200 p-4">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-slate-700">検知結果・人間がやること</h2>
              {result && (
                <span className="text-sm font-bold text-indigo-600">
                  合計 {result.total_count} 件
                </span>
              )}
            </div>

            {!result ? (
              <div className="h-96 flex items-center justify-center text-slate-400 text-sm">
                左にコードを貼って「コードをチェックする」を押してください
              </div>
            ) : (
              <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
                {result.issues.map((issue, index) => {
                  const isDone = !!checkedTasks[index]
                  return (
                    <div
                      key={index}
                      className={`p-4 rounded-lg border transition ${
                        isDone ? "bg-slate-50 border-slate-200 opacity-60" : "bg-white border-slate-200"
                      }`}
                    >
                      {/* 上段：優先度バッジ・種類・場所 */}
                      <div className="flex items-center justify-between gap-2 mb-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className={`text-xs font-bold px-2 py-0.5 rounded border ${PRIORITY_STYLE[issue.priority] || ""}`}>
                            優先度：{issue.priority}
                          </span>
                          <span className="font-bold text-sm text-slate-900">
                            {issue.category}
                          </span>
                        </div>
                        <span className="text-xs font-mono text-slate-500 shrink-0">
                          {issue.line}行目 {issue.function_name ? `(${issue.function_name})` : ""}
                        </span>
                      </div>

                      {/* 中段：なぜ問題か */}
                      <p className="text-xs text-slate-600 mb-3">
                        <span className="font-semibold">問題点：</span>{issue.reason}
                      </p>

                      {/* 下段：人間がやること（チェックボックス付き） */}
                      <label className="flex items-start gap-2 p-2.5 bg-indigo-50/60 rounded-md cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isDone}
                          onChange={() => toggleTask(index)}
                          className="mt-0.5 accent-indigo-600"
                        />
                        <span className={`text-sm font-medium ${isDone ? "line-through text-slate-400" : "text-slate-800"}`}>
                          {issue.action}
                        </span>
                      </label>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}