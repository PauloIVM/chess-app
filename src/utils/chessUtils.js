/**
 * Convert FEN string to react-chessboard position object
 * { e4: 'wP', d1: 'wQ', ... }
 */
export function fenToPositionObj(fen) {
  const position = {}
  const boardPart = fen.split(' ')[0]
  const rows = boardPart.split('/')

  rows.forEach((row, rowIdx) => {
    let colIdx = 0
    for (const char of row) {
      if (char >= '1' && char <= '8') {
        colIdx += parseInt(char)
      } else {
        const rank = 8 - rowIdx
        const file = String.fromCharCode(97 + colIdx)
        const square = file + rank
        const color = char === char.toUpperCase() ? 'w' : 'b'
        const pieceType = char.toUpperCase()
        position[square] = color + pieceType
        colIdx++
      }
    }
  })

  return position
}

/**
 * Convert react-chessboard position object back to FEN board part
 */
export function positionObjToFen(position, activeColor = 'w') {
  let fenRows = []

  for (let rank = 8; rank >= 1; rank--) {
    let row = ''
    let empty = 0
    for (let fileIdx = 0; fileIdx < 8; fileIdx++) {
      const file = String.fromCharCode(97 + fileIdx)
      const square = file + rank
      const piece = position[square]

      if (piece) {
        if (empty > 0) {
          row += empty
          empty = 0
        }
        const color = piece[0] // 'w' or 'b'
        const type = piece[1] // 'K', 'Q', etc.
        row += color === 'w' ? type.toUpperCase() : type.toLowerCase()
      } else {
        empty++
      }
    }
    if (empty > 0) row += empty
    fenRows.push(row)
  }

  return `${fenRows.join('/')} ${activeColor} KQkq - 0 1`
}
