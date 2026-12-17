import { useState, useRef } from 'react'

const SAMPLE_CODE = `import os
import json

def calc_total(items):
    total = 0
    for i in items:
        if i > 0:
            if i < 100:
                if i != 50:
                    total += i * 1.1
    return total
`

const PRIORITY_BADGE = {
  高: "bg-rose-500/20 text-rose-300 border-rose-500/50",
  中: "bg-amber-500/20 text-amber-300 border-amber-500/50",
  低: "bg-sky-500/20 text-sky-300 border-sky-500/50",
}

export default function App() {
  const [code, setCode] = useState(SAMPLE_CODE)
  const [fileName, setFileName] = useState("target.py")
  const [result, setResult] = useState(null)
  const [checkedTasks, setCheckedTasks] = useState({})
  const [selectedLine, setSelectedLine] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")
  const fileInputRef = useRef(null)

  // FastAPI（http://localhost:8000/analyze）にコードを送信してチェックする
  const runAnalyze = async (targetCode) => {
    setIsLoading(true)
    setError("")
    try {
      const response = await fetch("http://localhost:8000/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: targetCode }),
      })
      if (!response.ok) {
        throw new Error(`サーバーエラー (${response.status})`)
      }
      const data = await response.json()
      setResult(data)
      setCheckedTasks({})
      setSelectedLine(data.issues?.[0]?.["場所"] ?? null)
    } catch (err) {
      setError("バックエンドに接続できませんでした。api.py が起動しているか確認してください。")
    } finally {
      setIsLoading(false)
    }
  }

  // .pyファイルを選択したときの処理
  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const text = await file.text()
    setFileName(file.name)
    setCode(text)
    // 同じファイルをもう一度選び直せるようにリセット
    e.target.value = ""
    // 読み込んだら自動でチェックを実行
    await runAnalyze(text)
  }

  const toggleTask = (index) => {
    setCheckedTasks((prev) => ({ ...prev, [index]: !prev[index] }))
  }

  const lines = code.split('\n')
  const issues = result?.issues || []
  const doneCount = Object.values(checkedTasks).filter(Boolean).length

  return (
    <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col font-sans">
      {/* 上部バー */}
      <header className="h-14 border-b border-slate-800 bg-slate-900 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-indigo-500"></span>
          <h1 className="font-bold text-slate-100 tracking-wide">Baton</h1>
        </div>

        <div className="flex items-center gap-3">
          {issues.length > 0 && (
            <span className="text-xs font-mono text-slate-400 mr-1">
              進捗: <strong className="text-indigo-400">{doneCount} / {issues.length}</strong> 完了
            </span>
          )}

          {/* .pyファイル読み込み用の隠しinputとボタン */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".py"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-sm font-medium rounded-md transition cursor-pointer"
          >
            📂 .pyファイルを開く
          </button>

          <button
            onClick={() => runAnalyze(code)}
            disabled={isLoading}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white text-sm font-semibold rounded-md transition cursor-pointer"
          >
            {isLoading ? "解析中..." : "▶ チェックを実行"}
          </button>
        </div>
      </header>

      {/* エラー表示 */}
      {error && (
        <div className="bg-rose-950/80 border-b border-rose-800 text-rose-200 text-xs px-6 py-2.5">
          ⚠ {error}
        </div>
      )}

      {/* メイン2画面 */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
        {/* 左：行番号付きエディタ風ビュー */}
        <section className="flex flex-col bg-slate-950 p-4">
          <div className="text-xs font-mono text-slate-400 mb-2 flex justify-between">
            <span>{fileName}</span>
            <span>{lines.length} 行</span>
          </div>
          <div className="flex-1 bg-slate-900 rounded-lg border border-slate-800 overflow-hidden flex flex-col">
            {/* 行ハイライト確認用プレビュー */}
            <div className="p-3 font-mono text-sm overflow-auto border-b border-slate-800 max-h-64">
              {lines.map((line, i) => {
                const lineNum = i + 1
                const isHighlighted = selectedLine === lineNum
                return (
                  <div
                    key={i}
                    className={`flex px-2 py-0.5 rounded ${
                      isHighlighted ? "bg-rose-500/20 border-l-2 border-rose-400" : ""
                    }`}
                  >
                    <span className="w-8 text-slate-500 select-none text-right pr-3">{lineNum}</span>
                    <span className="whitespace-pre text-slate-200">{line || " "}</span>
                  </div>
                )
              })}
            </div>
            {/* コード編集エリア */}
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              className="w-full flex-1 min-h-40 p-3 bg-slate-950/60 text-slate-300 font-mono text-xs focus:outline-none"
              placeholder="ここにPythonコードを貼り付け..."
            />
          </div>
        </section>

        {/* 右：検知リスト */}
        <section className="p-4 bg-slate-900/40 overflow-y-auto">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-mono uppercase tracking-wider text-slate-400">
              Problems & Human Tasks ({result ? result.total_count : 0})
            </h2>
            <span className="text-xs text-slate-500">カードをクリックで該当行をハイライト</span>
          </div>

          {!result ? (
            <div className="h-64 flex items-center justify-center text-slate-500 text-sm">
              「📂 .pyファイルを開く」または「▶ チェックを実行」で解析を開始してください
            </div>
          ) : issues.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-emerald-400 text-sm font-semibold">
              ✓ 問題は見つかりませんでした！引き継ぎ準備OKです。
            </div>
          ) : (
            <div className="space-y-3">
              {issues.map((issue, index) => {
                const isDone = !!checkedTasks[index]
                const isSelected = selectedLine === issue["場所"]
                const hasFunc = issue["関数名"] && issue["関数名"] !== "-"

                return (
                  <div
                    key={index}
                    onClick={() => setSelectedLine(issue["場所"])}
                    className={`p-4 rounded-lg border transition cursor-pointer ${
                      isSelected
                        ? "bg-slate-800/90 border-indigo-500"
                        : "bg-slate-900 border-slate-800 hover:border-slate-700"
                    } ${isDone ? "opacity-50" : ""}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`text-xs px-2 py-0.5 rounded border font-mono ${PRIORITY_BADGE[issue["優先度"]] || ""}`}>
                          {issue["優先度"]}
                        </span>
                        <span className="font-bold text-sm text-slate-100">{issue["種類"]}</span>
                      </div>
                      <span className="text-xs font-mono text-indigo-400">
                        Ln {issue["場所"]} {hasFunc ? `• ${issue["関数名"]}()` : ""}
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 mb-3">{issue["なぜ問題か"]}</p>
                    <label
                      onClick={(e) => e.stopPropagation()}
                      className="flex items-start gap-2.5 p-2.5 rounded bg-slate-950/70 border border-slate-800 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={isDone}
                        onChange={() => toggleTask(index)}
                        className="mt-0.5 accent-indigo-500"
                      />
                      <span className={`text-sm ${isDone ? "line-through text-slate-500" : "text-slate-200"}`}>
                        {issue["人間がやること"]}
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
  )
}