import { useState, useEffect, useRef } from 'react'
import { treeToFullPGN } from '../utils/moveTree'

// ---- Tree rendering helpers ----

/**
 * Renders a variation starting FROM varNode (including varNode's own move).
 */
function renderVariation(varNode, currentNodeId, onNodeClick) {
  const items = []

  const numText = varNode.color === 'w'
    ? `${varNode.moveNumber}.`
    : `${varNode.moveNumber}...`

  items.push(
    <span key={`num-v-${varNode.id}`} className="pgn-num">{numText}</span>
  )
  items.push(
    <span
      key={varNode.id}
      data-node-id={varNode.id}
      className={`pgn-move${varNode.id === currentNodeId ? ' pgn-move--current' : ''}`}
      onClick={() => onNodeClick(varNode)}
    >
      {varNode.san}
    </span>
  )
  if (varNode.comment) {
    items.push(
      <span key={`comment-v-${varNode.id}`} className="pgn-comment">{`{${varNode.comment}}`}</span>
    )
  }

  items.push(...renderLine(varNode, currentNodeId, onNodeClick))
  return items
}

/**
 * Renders all moves that are children of parentNode, following the main line
 * and embedding variations inline as (…).
 */
function renderLine(parentNode, currentNodeId, onNodeClick) {
  const items = []
  let cur = parentNode
  let prevWasVariation = false

  while (cur.children.length > 0) {
    const main = cur.children[0]

    // Move number: always for white; for black only after a variation
    if (main.color === 'w') {
      items.push(<span key={`num-${main.id}`} className="pgn-num">{main.moveNumber}.</span>)
    } else if (prevWasVariation) {
      items.push(<span key={`num-${main.id}`} className="pgn-num">{main.moveNumber}...</span>)
    }

    items.push(
      <span
        key={main.id}
        data-node-id={main.id}
        className={`pgn-move${main.id === currentNodeId ? ' pgn-move--current' : ''}`}
        onClick={() => onNodeClick(main)}
      >
        {main.san}
      </span>
    )
    if (main.comment) {
      items.push(
        <span key={`comment-${main.id}`} className="pgn-comment">{`{${main.comment}}`}</span>
      )
    }

    // Variations: siblings after the first child
    prevWasVariation = false
    for (let i = 1; i < cur.children.length; i++) {
      const varItems = renderVariation(cur.children[i], currentNodeId, onNodeClick)
      items.push(
        <span key={`var-${cur.children[i].id}`} className="pgn-variation">
          ({varItems})
        </span>
      )
      prevWasVariation = true
    }

    cur = main
  }

  return items
}

// ---- Component ----

export default function PGNPanel({
  root,
  currentNodeId,
  onNavigate,
  onGoBack,
  onGoForward,
  onGoToStart,
  onGoToEnd,
  canGoBack,
  canGoForward,
  onPGNChange,
  freeMode,
}) {
  const [isEditing, setIsEditing] = useState(false)
  const [editValue, setEditValue] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  const textareaRef = useRef(null)

  // Scroll current move into view whenever it changes
  useEffect(() => {
    if (isEditing) return
    const el = document.querySelector(`[data-node-id="${currentNodeId}"]`)
    el?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
  }, [currentNodeId, isEditing])

  const openEditor = () => {
    setEditValue(treeToFullPGN(root))
    setIsEditing(true)
    setError('')
    setTimeout(() => textareaRef.current?.focus(), 50)
  }

  const applyEdit = () => {
    const result = onPGNChange(editValue)
    if (result === false) {
      setError('PGN inválido. Verifique o formato e tente novamente.')
    } else {
      setIsEditing(false)
      setError('')
    }
  }

  const cancelEdit = () => {
    setIsEditing(false)
    setError('')
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Escape') cancelEdit()
    if (e.key === 'Enter' && e.ctrlKey) applyEdit()
  }

  const handlePaste = (e) => {
    const text = e.clipboardData.getData('text')
    // Auto-apply on paste
    setTimeout(() => {
      const result = onPGNChange(text)
      if (result === false) {
        setError('PGN inválido. Verifique o formato e tente novamente.')
      } else {
        setIsEditing(false)
        setError('')
      }
    }, 0)
  }

  const handleCopy = async () => {
    const pgn = treeToFullPGN(root)
    if (!pgn) return
    await navigator.clipboard.writeText(pgn)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const handleExport = () => {
    const pgn = treeToFullPGN(root)
    if (!pgn) return
    const blob = new Blob([pgn], { type: 'application/x-chess-pgn' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'partida.pgn'
    a.click()
    URL.revokeObjectURL(url)
  }

  const hasContent = root.children.length > 0
  const navDisabled = freeMode

  return (
    <div className="pgn-panel">
      {/* Header */}
      <div className="pgn-header">
        <span className="pgn-title">PGN</span>
        <div className="pgn-actions">
          {isEditing ? (
            <>
              <button className="btn btn-apply" onClick={applyEdit}>Aplicar</button>
              <button className="btn btn-cancel" onClick={cancelEdit}>Cancelar</button>
            </>
          ) : (
            <>
              <button className="btn btn-edit" onClick={openEditor}>Editar</button>
              <button className="btn btn-copy" onClick={handleCopy} disabled={!hasContent}>
                {copied ? 'Copiado!' : 'Copiar'}
              </button>
              <button className="btn btn-export" onClick={handleExport} disabled={!hasContent} title="Exportar PGN como arquivo">
                Exportar
              </button>
            </>
          )}
        </div>
      </div>

      {/* Body */}
      {isEditing ? (
        <div className="pgn-edit-area">
          <textarea
            ref={textareaRef}
            value={editValue}
            onChange={e => setEditValue(e.target.value)}
            onKeyDown={handleKeyDown}
            onPaste={handlePaste}
            placeholder="Cole ou digite o PGN aqui..."
            className="pgn-textarea"
            spellCheck={false}
          />
          {error && <div className="pgn-error">{error}</div>}
          <div className="pgn-hint">Ctrl+Enter para aplicar • Esc para cancelar</div>
        </div>
      ) : (
        <div className="pgn-display">
          {hasContent ? (
            <div className="pgn-moves-container">
              {renderLine(root, currentNodeId, onNavigate)}
            </div>
          ) : (
            <div className="pgn-empty">
              Nenhum movimento ainda.
              <button className="btn-paste-hint" onClick={openEditor}>
                Clique para colar um PGN
              </button>
            </div>
          )}
        </div>
      )}

      {/* Navigation buttons */}
      <div className="pgn-nav">
        <button
          className="nav-btn"
          onClick={onGoToStart}
          disabled={navDisabled || !canGoBack}
          title="Início"
        >⏮</button>
        <button
          className="nav-btn"
          onClick={onGoBack}
          disabled={navDisabled || !canGoBack}
          title="Voltar (←)"
        >◀</button>
        <button
          className="nav-btn"
          onClick={onGoForward}
          disabled={navDisabled || !canGoForward}
          title="Avançar (→)"
        >▶</button>
        <button
          className="nav-btn"
          onClick={onGoToEnd}
          disabled={navDisabled || !canGoForward}
          title="Fim"
        >⏭</button>
      </div>
    </div>
  )
}
