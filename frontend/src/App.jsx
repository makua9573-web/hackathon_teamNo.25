import { useState, useRef, useEffect, useCallback } from 'react'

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

const LINE_HEIGHT = 24 // 1行の高さ（px）を行番号・ハイライト・入力欄で統一

// 白・黒・赤1色のみで優先度を表現
const PRIORITY_STYLE = {
  高: "bg-red-700 text-white border-red-700 font-bold",
  中: "bg-white text-red-700 border-red-700 font-bold",
  低: "bg-white text-neutral-700 border-neutral-400",
}

export default function App() {
  const [code, setCode] = useState(SAMPLE_CODE)
  const [fileName, setFileName] = useState("target.py")
  const [result, setResult] = useState(null)
  const [checkedTasks, setCheckedTasks] = useState({})
  const [selectedLine, setSelectedLine] = useState(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState("")

  // ミニマップの表示範囲（ビューポート枠）用
  const [scrollMetrics, setScrollMetrics] = useState({
    topPercent: 0,
    heightPercent: 100,
  })

  const fileInputRef = useRef(null)
  const textareaRef = useRef(null)
  const gutterRef = useRef(null)
  const backdropRef = useRef(null)
  const minimapRef = useRef(null)
  const isDraggingMinimap = useRef(false)

  // スクロール位置からミニマップの現在位置枠を計算
  const updateScrollMetrics = useCallback(() => {
    const textarea = textareaRef.current
    if (!textarea) return
    const { scrollTop, scrollHeight, clientHeight } = textarea
    if (scrollHeight <= 0) return

    const heightPercent = Math.min(100, (clientHeight / scrollHeight) * 100)
    const topPercent = Math.min(100 - heightPercent, (scrollTop / scrollHeight) * 100)
    setScrollMetrics({ topPercent, heightPercent })
  }, [])

  useEffect(() => {
    updateScrollMetrics()
    window.addEventListener("resize", updateScrollMetrics)
    return () => window.removeEventListener("resize", updateScrollMetrics)
  }, [code, updateScrollMetrics])

  // 指定した行番号まで左のコード欄をスクロールする
  const scrollToLine = (lineNum) => {
    setSelectedLine(lineNum)
    const textarea = textareaRef.current
    if (!textarea || !lineNum) return

    const targetTop = (lineNum - 1) * LINE_HEIGHT
    const centerOffset = textarea.clientHeight / 2 - LINE_HEIGHT / 2
    const nextScrollTop = Math.max(0, targetTop - centerOffset)

    textarea.scrollTo({
      top: nextScrollTop,
      behavior: "smooth",
    })
  }

  // textareaのスクロールに合わせて行番号・ハイライト・ミニマップ枠を同期
  const handleEditorScroll = (e) => {
    const { scrollTop } = e.target
    if (gutterRef.current) gutterRef.current.scrollTop = scrollTop
    if (backdropRef.current) backdropRef.current.scrollTop = scrollTop
    updateScrollMetrics()
  }

  // ミニマップのクリック・ドラッグ位置へスクロール移動
  const jumpByMinimap = (clientY) => {
    const minimap = minimapRef.current
    const textarea = textareaRef.current
    if (!minimap || !textarea) return

    const rect = minimap.getBoundingClientRect()
    const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height))
    const targetTop = ratio * textarea.scrollHeight - textarea.clientHeight / 2
    textarea.scrollTop = Math.max(0, Math.min(textarea.scrollHeight - textarea.clientHeight, targetTop))
    if (gutterRef.current) gutterRef.current.scrollTop = textarea.scrollTop
    if (backdropRef.current) backdropRef.current.scrollTop = textarea.scrollTop
    updateScrollMetrics()
  }

  const handleMinimapMouseDown = (e) => {
    isDraggingMinimap.current = true
    jumpByMinimap(e.clientY)
  }

  useEffect(() => {
    const handleMouseMove = (e) => {
      if (!isDraggingMinimap.current) return
      jumpByMinimap(e.clientY)
    }
    const handleMouseUp = () => {
      isDraggingMinimap.current = false
    }
    window.addEventListener("mousemove", handleMouseMove)
    window.addEventListener("mouseup", handleMouseUp)
    return () => {
      window.removeEventListener("mousemove", handleMouseMove)
      window.removeEventListener("mouseup", handleMouseUp)
    }
  }, [])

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
      const firstLine = data.issues?.[0]?.["場所"] ?? null
      if (firstLine) {
        scrollToLine(firstLine)
      } else {
        setSelectedLine(null)
      }
    } catch (err) {
      setError("バックエンドに接続できませんでした。api.py が起動しているか確認してください。")
    } finally {
      setIsLoading(false)
    }
  }

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    const text = await file.text()
    setFileName(file.name)
    setCode(text)
    e.target.value = ""
    await runAnalyze(text)
  }

  // 編集したコードを.pyファイルとしてダウンロードする
  const handleFileExport = () => {
    const exportName = fileName.endsWith(".py") ? fileName : `${fileName}.py`
    const blob = new Blob([code], { type: "text/x-python;charset=utf-8" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = exportName
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const toggleTask = (index) => {
    setCheckedTasks((prev) => ({ ...prev, [index]: !prev[index] }))
  }

  const lines = code.split('\n')
  const issues = result?.issues || []
  const issueLineSet = new Set(issues.map((issue) => issue["場所"]))
  const doneCount = Object.values(checkedTasks).filter(Boolean).length

  return (
    <div className="h-screen overflow-hidden bg-[#f7f6f2] text-neutral-900 flex flex-col font-sans">
      {/* 書類ヘッダー */}
      <header className="shrink-0 bg-white border-b-2 border-neutral-900 px-6 py-2.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-baseline gap-3">
          <h1 className="text-xl font-bold tracking-tight text-neutral-900">Baton</h1>
        </div>

        <div className="flex items-center gap-2.5">
          {issues.length > 0 && (
            <span className="text-xs font-mono text-neutral-700 border border-neutral-300 px-2.5 py-1 bg-[#f7f6f2]">
              確認進捗: <strong className="text-red-700">{doneCount} / {issues.length}</strong>
            </span>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept=".py"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 bg-white hover:bg-neutral-100 border border-neutral-900 text-neutral-900 text-xs font-medium transition cursor-pointer"
          >
            .pyファイルを開く
          </button>

          <button
            onClick={handleFileExport}
            disabled={!code}
            className="px-3 py-1.5 bg-white hover:bg-neutral-100 disabled:opacity-40 border border-neutral-900 text-neutral-900 text-xs font-medium transition cursor-pointer"
          >
            .pyを保存
          </button>

          <button
            onClick={() => runAnalyze(code)}
            disabled={isLoading}
            className="px-4 py-1.5 bg-red-700 hover:bg-red-800 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer"
          >
            {isLoading ? "点検中..." : "点検を実行"}
          </button>
        </div>
      </header>

      {/* エラー表示 */}
      {error && (
        <div className="shrink-0 bg-red-50 border-b border-red-700 text-red-800 text-xs px-6 py-2 font-medium">
          {error}
        </div>
      )}

      {/* メイン2画面（左右で独立スクロール） */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-neutral-300 overflow-hidden">
        {/* 左：そのまま編集できる赤ペン付きコードエディタ＋ミニマップ */}
        <section className="lg:col-span-6 h-full min-h-0 flex flex-col bg-white p-4 overflow-hidden">
          <div className="shrink-0 flex items-center justify-between border-b border-neutral-900 pb-1.5 mb-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-500 shrink-0">対象ファイル</span>
              <span className="text-xs font-mono font-bold text-neutral-900 truncate">{fileName}</span>
              <span className="text-xs font-mono text-neutral-500 shrink-0">({lines.length}行)</span>
            </div>
            <span className="text-[11px] text-neutral-500 shrink-0">直接編集可 / 右端ミニマップで移動</span>
          </div>

          {/* 行番号 ＋ コード本体 ＋ ミニマップ */}
          <div className="flex-1 min-h-0 flex border border-neutral-300 bg-white overflow-hidden font-mono text-xs">
            {/* 左端：行番号と赤線 */}
            <div
              ref={gutterRef}
              className="w-11 shrink-0 overflow-hidden select-none bg-neutral-50 border-r border-neutral-200 pt-2 pb-10"
            >
              {lines.map((_, i) => {
                const lineNum = i + 1
                const isHighlighted = selectedLine === lineNum
                const hasIssue = issueLineSet.has(lineNum)
                return (
                  <div
                    key={i}
                    style={{ height: `${LINE_HEIGHT}px`, lineHeight: `${LINE_HEIGHT}px` }}
                    className={`pr-2 text-right border-l-4 ${
                      isHighlighted
                        ? "bg-red-50 border-l-red-700 text-red-700 font-bold"
                        : hasIssue
                        ? "border-l-red-300 text-neutral-600"
                        : "border-l-transparent text-neutral-400"
                    }`}
                  >
                    {lineNum}
                  </div>
                )
              })}
            </div>

            {/* 中央：コード本体（背景ハイライト層 + 透明textarea） */}
            <div className="relative flex-1 min-w-0 h-full overflow-hidden">
              <div
                ref={backdropRef}
                aria-hidden="true"
                className="absolute inset-0 overflow-hidden pointer-events-none pt-2 pb-10"
              >
                {lines.map((_, i) => {
                  const lineNum = i + 1
                  const isHighlighted = selectedLine === lineNum
                  return (
                    <div
                      key={i}
                      style={{ height: `${LINE_HEIGHT}px` }}
                      className={`w-full border-b border-neutral-100 ${
                        isHighlighted ? "bg-red-50" : ""
                      }`}
                    />
                  )
                })}
              </div>

              <textarea
                ref={textareaRef}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                onScroll={handleEditorScroll}
                spellCheck={false}
                wrap="off"
                style={{ lineHeight: `${LINE_HEIGHT}px` }}
                className="relative z-10 w-full h-full pt-2 pb-10 px-3 bg-transparent text-neutral-900 font-mono text-xs resize-none focus:outline-none overflow-auto whitespace-pre"
                placeholder="ここにPythonコードを貼り付け..."
              />
            </div>

            {/* 右端：VS Code風ミニマップ（全体俯瞰＆クリック・ドラッグ移動） */}
            <div
              ref={minimapRef}
              onMouseDown={handleMinimapMouseDown}
              title="クリックまたはドラッグでコードを移動"
              className="relative w-16 shrink-0 bg-[#faf9f5] border-l border-neutral-200 select-none cursor-pointer overflow-hidden"
            >
              {/* コード全体のシルエット */}
              <div className="absolute inset-0 py-1 px-1.5 flex flex-col justify-between pointer-events-none">
                {lines.map((line, i) => {
                  const lineNum = i + 1
                  const isSelected = selectedLine === lineNum
                  const hasIssue = issueLineSet.has(lineNum)
                  const trimmed = line.trim()
                  const indent = Math.min(40, (line.length - line.trimStart().length) * 1.5)
                  const barWidth = trimmed.length === 0 ? 0 : Math.min(100 - indent, Math.max(12, trimmed.length * 1.4))

                  return (
                    <div key={i} className="relative w-full flex-1 flex items-center min-h-[1px]">
                      {barWidth > 0 && (
                        <div
                          style={{
                            marginLeft: `${indent}%`,
                            width: `${barWidth}%`,
                          }}
                          className={`h-[2px] max-h-full ${
                            isSelected
                              ? "bg-red-700"
                              : hasIssue
                              ? "bg-red-400"
                              : "bg-neutral-300"
                          }`}
                        />
                      )}
                      {/* 右端の指摘マーカー */}
                      {hasIssue && (
                        <span
                          className={`absolute right-0 w-1.5 h-[3px] ${
                            isSelected ? "bg-red-700" : "bg-red-400"
                          }`}
                        />
                      )}
                    </div>
                  )
                })}
              </div>

              {/* 現在の表示範囲（ビューポート枠） */}
              <div
                style={{
                  top: `${scrollMetrics.topPercent}%`,
                  height: `${scrollMetrics.heightPercent}%`,
                }}
                className="absolute left-0 right-0 bg-neutral-900/10 border-y border-neutral-500/50 pointer-events-none"
              />
            </div>
          </div>
        </section>

        {/* 右：赤ペン添削・点検結果表（少し詰めたコンパクト版） */}
        <section className="lg:col-span-6 h-full min-h-0 flex flex-col p-4 bg-[#f7f6f2] overflow-hidden">
          <div className="shrink-0 flex items-baseline justify-between border-b border-neutral-900 pb-1.5 mb-2.5">
            <div className="flex items-baseline gap-3">
              <h2 className="text-xs font-bold text-neutral-900">点検結果一覧</h2>
              <span className="text-xs font-mono text-neutral-600">
                検知件数: <strong className={result && result.total_count > 0 ? "text-red-700" : "text-neutral-900"}>{result ? result.total_count : 0}件</strong>
              </span>
            </div>
            <span className="text-[11px] text-neutral-500">行クリックで該当箇所へ移動</span>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto">
            {!result ? (
              <div className="h-56 bg-white border border-neutral-300 flex items-center justify-center text-neutral-500 text-xs">
                右上の「.pyファイルを開く」または「点検を実行」から開始してください
              </div>
            ) : issues.length === 0 ? (
              <div className="h-56 bg-white border-2 border-neutral-900 flex flex-col items-center justify-center gap-1.5">
                <span className="text-sm font-bold text-neutral-900">指摘事項なし（0件）</span>
                <span className="text-xs text-neutral-600">引き継ぎ可能な状態です。</span>
              </div>
            ) : (
              <div className="bg-white border border-neutral-900 overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead className="sticky top-0 z-10">
                    <tr className="border-b-2 border-neutral-900 bg-neutral-100 text-[11px] text-neutral-700">
                      <th className="py-1.5 px-2 w-8 text-center border-r border-neutral-300">済</th>
                      <th className="py-1.5 px-2 w-12 text-center border-r border-neutral-300">優先</th>
                      <th className="py-1.5 px-2 w-28 border-r border-neutral-300">場所 / 関数</th>
                      <th className="py-1.5 px-2 border-r border-neutral-300">指摘内容（種類・理由）</th>
                      <th className="py-1.5 px-2">人間がやること</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-300">
                    {issues.map((issue, index) => {
                      const isDone = !!checkedTasks[index]
                      const isSelected = selectedLine === issue["場所"]
                      const hasFunc = issue["関数名"] && issue["関数名"] !== "-"

                      return (
                        <tr
                          key={index}
                          onClick={() => scrollToLine(issue["場所"])}
                          className={`cursor-pointer transition ${
                            isSelected ? "bg-red-50/80" : "hover:bg-neutral-50"
                          } ${isDone ? "opacity-45" : ""}`}
                        >
                          <td
                            onClick={(e) => e.stopPropagation()}
                            className="py-2 px-2 text-center border-r border-neutral-200 align-top"
                          >
                            <input
                              type="checkbox"
                              checked={isDone}
                              onChange={() => toggleTask(index)}
                              className="accent-red-700 w-3.5 h-3.5 cursor-pointer"
                            />
                          </td>
                          <td className="py-2 px-2 text-center border-r border-neutral-200 align-top">
                            <span
                              className={`inline-block text-[11px] px-1.5 py-0.5 border font-mono leading-none ${
                                PRIORITY_STYLE[issue["優先度"]] || ""
                              }`}
                            >
                              {issue["優先度"]}
                            </span>
                          </td>
                          <td className="py-2 px-2 border-r border-neutral-200 align-top font-mono text-[11px]">
                            <div className="font-bold text-red-700 whitespace-nowrap">{issue["場所"]}行目</div>
                            {hasFunc && (
                              <div className="text-neutral-600 mt-0.5 truncate max-w-[110px]" title={`${issue["関数名"]}()`}>
                                {issue["関数名"]}()
                              </div>
                            )}
                          </td>
                          <td className="py-2 px-2 border-r border-neutral-200 align-top">
                            <div className="font-bold text-neutral-900 leading-snug">{issue["種類"]}</div>
                            <div className="text-[11px] text-neutral-600 mt-0.5 leading-snug">{issue["なぜ問題か"]}</div>
                          </td>
                          <td className="py-2 px-2 align-top">
                            <span className={`text-xs font-medium leading-snug ${isDone ? "line-through text-neutral-500" : "text-red-800"}`}>
                              {issue["人間がやること"]}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  )
}