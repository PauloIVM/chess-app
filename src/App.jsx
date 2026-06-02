import { useState, useCallback, useRef, useMemo, useEffect } from 'react'
import { Chess } from 'chess.js'
import { Chessboard } from 'react-chessboard'
import PGNPanel from './components/PGNPanel'
import { fenToPositionObj, positionObjToFen } from './utils/chessUtils'
import { createRootNode, addMove, findNodeById } from './utils/moveTree'
import { parsePGN } from './utils/pgnParser'
import './App.css'

const LIGHT_SQUARE = '#eeeed2'
const DARK_SQUARE = '#769656'
const SELECTED_COLOR = 'rgba(20, 85, 30, 0.5)'
const LAST_MOVE_COLOR = 'rgba(255, 255, 0, 0.4)'

function getHighlightStyles(selectedSquare, validMoves, lastMove, chessInstance) {
  const styles = {}

  if (lastMove) {
    styles[lastMove.from] = { backgroundColor: LAST_MOVE_COLOR }
    styles[lastMove.to] = { backgroundColor: LAST_MOVE_COLOR }
  }

  if (selectedSquare) {
    styles[selectedSquare] = { backgroundColor: SELECTED_COLOR }
  }

  validMoves.forEach(square => {
    const hasPiece = chessInstance?.get(square)
    if (hasPiece) {
      styles[square] = {
        background: 'radial-gradient(transparent 0%, transparent 79%, rgba(20, 85, 0, 0.3) 80%)',
        borderRadius: '50%',
      }
    } else {
      styles[square] = {
        background: 'radial-gradient(rgba(20, 85, 0, 0.5) 19%, rgba(0,0,0,0) 20%)',
        borderRadius: '50%',
      }
    }
  })

  return styles
}

export default function App() {
  // ---- Move tree (mutable ref, mutations trigger re-renders via currentNodeId) ----
  const treeRef = useRef(null)
  if (treeRef.current === null) treeRef.current = createRootNode()

  const [currentNodeId, setCurrentNodeId] = useState(treeRef.current.id)

  // ---- Free mode ----
  const [freeMode, setFreeMode] = useState(false)
  const [freePosition, setFreePosition] = useState(null)

  // ---- Selection & highlights ----
  const [selectedSquare, setSelectedSquare] = useState(null)
  const [validMoves, setValidMoves] = useState([])
  const [lastMove, setLastMove] = useState(null)

  // ---- Derived ----
  const currentNode = findNodeById(treeRef.current, currentNodeId) ?? treeRef.current
  const currentFen = freeMode && freePosition
    ? positionObjToFen(freePosition, 'w')
    : currentNode.fen

  const chess = useMemo(() => new Chess(currentFen), [currentFen])

  const clearSelection = useCallback(() => {
    setSelectedSquare(null)
    setValidMoves([])
  }, [])

  // ---- Navigation ----
  const goBack = useCallback(() => {
    if (currentNode.parent) {
      setCurrentNodeId(currentNode.parent.id)
      setLastMove(null)
      clearSelection()
    }
  }, [currentNode, clearSelection])

  const goForward = useCallback(() => {
    if (currentNode.children.length > 0) {
      setCurrentNodeId(currentNode.children[0].id)
      clearSelection()
    }
  }, [currentNode, clearSelection])

  const goToStart = useCallback(() => {
    setCurrentNodeId(treeRef.current.id)
    setLastMove(null)
    clearSelection()
  }, [clearSelection])

  const goToEnd = useCallback(() => {
    let cur = currentNode
    while (cur.children.length > 0) cur = cur.children[0]
    setCurrentNodeId(cur.id)
    clearSelection()
  }, [currentNode, clearSelection])

  const navigateToNode = useCallback((node) => {
    setCurrentNodeId(node.id)
    setLastMove(null)
    clearSelection()
  }, [clearSelection])

  // Arrow key navigation
  useEffect(() => {
    const handle = (e) => {
      if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return
      if (freeMode) return
      if (e.key === 'ArrowLeft') { e.preventDefault(); goBack() }
      if (e.key === 'ArrowRight') { e.preventDefault(); goForward() }
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [freeMode, goBack, goForward])

  // ---- Move logic ----
  const makeMoveOnTree = useCallback((from, to, promotion = 'q') => {
    const tempChess = new Chess(currentNode.fen)
    let result
    try { result = tempChess.move({ from, to, promotion }) } catch { return false }
    if (!result) return false

    const newNode = addMove(currentNode, result.san, tempChess.fen())
    setCurrentNodeId(newNode.id)
    setLastMove({ from, to })
    clearSelection()
    return true
  }, [currentNode, clearSelection])

  // ---- Click handlers ----
  const handleValidModeClick = useCallback((square) => {
    if (selectedSquare) {
      if (validMoves.includes(square)) {
        if (makeMoveOnTree(selectedSquare, square)) return
      }
    }
    const piece = chess.get(square)
    if (piece && piece.color === chess.turn()) {
      setSelectedSquare(square)
      setValidMoves(chess.moves({ square, verbose: true }).map(m => m.to))
    } else {
      clearSelection()
    }
  }, [selectedSquare, validMoves, chess, makeMoveOnTree, clearSelection])

  const handleFreeModeClick = useCallback((square) => {
    const pos = freePosition || fenToPositionObj(currentFen)
    if (selectedSquare) {
      if (square === selectedSquare) { clearSelection(); return }
      const piece = pos[selectedSquare]
      if (piece) {
        const newPos = { ...pos }
        delete newPos[selectedSquare]
        newPos[square] = piece
        setFreePosition(newPos)
        setLastMove({ from: selectedSquare, to: square })
        clearSelection()
        return
      }
    }
    if (pos[square]) setSelectedSquare(square)
    else clearSelection()
  }, [selectedSquare, freePosition, currentFen, clearSelection])

  const handleSquareClick = useCallback((square) => {
    if (freeMode) handleFreeModeClick(square)
    else handleValidModeClick(square)
  }, [freeMode, handleFreeModeClick, handleValidModeClick])

  const handlePieceDrop = useCallback((source, target) => {
    if (freeMode) {
      const pos = freePosition || fenToPositionObj(currentFen)
      const piece = pos[source]
      if (!piece) return false
      const newPos = { ...pos }
      delete newPos[source]
      newPos[target] = piece
      setFreePosition(newPos)
      setLastMove({ from: source, to: target })
      clearSelection()
      return true
    }
    return makeMoveOnTree(source, target)
  }, [freeMode, freePosition, currentFen, makeMoveOnTree, clearSelection])

  // ---- Mode toggle ----
  const toggleFreeMode = useCallback(() => {
    if (!freeMode) {
      setFreePosition(fenToPositionObj(currentFen))
    } else {
      if (freePosition) {
        try {
          const fen = positionObjToFen(freePosition, 'w')
          const newRoot = createRootNode(fen)
          treeRef.current = newRoot
          setCurrentNodeId(newRoot.id)
        } catch { /* keep current tree */ }
      }
      setFreePosition(null)
    }
    setLastMove(null)
    clearSelection()
    setFreeMode(prev => !prev)
  }, [freeMode, freePosition, currentFen, clearSelection])

  // ---- PGN load ----
  const handlePGNChange = useCallback((pgn) => {
    try {
      const newRoot = parsePGN(pgn.trim())

      // If nothing was parsed, try chess.js as a last-resort validator to get a proper error
      if (newRoot.children.length === 0) {
        const testGame = new Chess()
        testGame.loadPgn(pgn.trim()) // throws on truly invalid PGN
        // loadPgn succeeded but empty — treat as valid empty game
      }

      // Navigate to end of main line
      let lastNode = newRoot
      while (lastNode.children.length > 0) lastNode = lastNode.children[0]

      treeRef.current = newRoot
      setCurrentNodeId(lastNode.id)
      setFreeMode(false)
      setFreePosition(null)
      setLastMove(null)
      clearSelection()
      return true
    } catch {
      return false
    }
  }, [clearSelection])

  // ---- Misc ----
  const isDraggablePiece = useCallback(({ piece }) => {
    if (freeMode) return true
    return piece[0] === chess.turn()
  }, [freeMode, chess])

  const resetGame = useCallback(() => {
    treeRef.current = createRootNode()
    setCurrentNodeId(treeRef.current.id)
    setLastMove(null)
    setFreeMode(false)
    setFreePosition(null)
    clearSelection()
  }, [clearSelection])

  const highlightStyles = getHighlightStyles(
    selectedSquare, validMoves, lastMove, freeMode ? null : chess
  )

  const canGoBack = !freeMode && !!currentNode.parent
  const canGoForward = !freeMode && currentNode.children.length > 0

  return (
    <div className="app">
      <div className="game-wrapper">
        <div className="board-section">
          <div className="board-header">
            <div className="game-status">
              {!freeMode && (
                <>
                  {chess.isCheckmate() && <span className="status-badge status-checkmate">Xeque-mate!</span>}
                  {chess.isDraw() && <span className="status-badge status-draw">Empate</span>}
                  {chess.isCheck() && !chess.isCheckmate() && <span className="status-badge status-check">Xeque!</span>}
                  {!chess.isGameOver() && (
                    <span className="turn-indicator">
                      <span className={`turn-dot ${chess.turn() === 'w' ? 'white' : 'black'}`} />
                      {chess.turn() === 'w' ? 'Turno das Brancas' : 'Turno das Pretas'}
                    </span>
                  )}
                </>
              )}
            </div>
            <button
              className={`mode-btn ${freeMode ? 'free' : 'valid'}`}
              onClick={toggleFreeMode}
            >
              {freeMode ? '🔓 Modo Livre' : '🔒 Movimentos Válidos'}
            </button>
          </div>

          <div className="board-wrapper">
            <Chessboard
              id="main-board"
              position={currentFen}
              onSquareClick={handleSquareClick}
              onPieceDrop={handlePieceDrop}
              isDraggablePiece={isDraggablePiece}
              customDarkSquareStyle={{ backgroundColor: DARK_SQUARE }}
              customLightSquareStyle={{ backgroundColor: LIGHT_SQUARE }}
              customSquareStyles={highlightStyles}
              customBoardStyle={{ borderRadius: '4px', boxShadow: '0 4px 24px rgba(0,0,0,0.6)' }}
              boardWidth={560}
              animationDuration={150}
            />
          </div>

          <div className="fen-box">
            <span className="fen-label">FEN</span>
            <span className="fen-value" title={currentFen}>{currentFen}</span>
            <button
              className="fen-copy-btn"
              onClick={() => navigator.clipboard.writeText(currentFen)}
              title="Copiar FEN"
            >⎘</button>
          </div>

          {!freeMode && (
            <div className="board-footer">
              <button className="btn-reset" onClick={resetGame}>Nova Partida</button>
            </div>
          )}
        </div>

        <PGNPanel
          root={treeRef.current}
          currentNodeId={currentNodeId}
          onNavigate={navigateToNode}
          onGoBack={goBack}
          onGoForward={goForward}
          onGoToStart={goToStart}
          onGoToEnd={goToEnd}
          canGoBack={canGoBack}
          canGoForward={canGoForward}
          onPGNChange={handlePGNChange}
          freeMode={freeMode}
        />
      </div>
    </div>
  )
}
