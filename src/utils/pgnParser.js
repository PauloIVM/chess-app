import { Chess } from 'chess.js'
import { createRootNode, addMove, STARTING_FEN } from './moveTree'

function extractStartFen(pgn) {
  const m = pgn.match(/\[FEN\s+"([^"]+)"\]/i)
  return m ? m[1] : STARTING_FEN
}

/**
 * Tokenize PGN text into a flat list of typed tokens.
 * Headers are stripped before tokenization.
 */
function tokenize(pgnText) {
  // Remove headers [Tag "Value"]
  const body = pgnText.replace(/\[[^\]]*\]/g, ' ')

  const tokens = []
  // Order matters: longer/specific patterns before generic catch-all
  const re = /\{[^}]*\}|;[^\n]*|\(|\)|1-0|0-1|1\/2-1\/2|\*|\d+\.+|\$\d+|[!?]+|[^\s(){}\[\]]+/g

  let m
  while ((m = re.exec(body)) !== null) {
    const val = m[0]

    if (val.startsWith('{')) {
      tokens.push({ type: 'comment', value: val.slice(1, -1).trim() })
    } else if (val.startsWith(';')) {
      // skip line comments
    } else if (val === '(') {
      tokens.push({ type: 'varStart' })
    } else if (val === ')') {
      tokens.push({ type: 'varEnd' })
    } else if (val === '1-0' || val === '0-1' || val === '1/2-1/2' || val === '*') {
      tokens.push({ type: 'result' })
    } else if (/^\d+\./.test(val)) {
      tokens.push({ type: 'moveNumber' })
    } else if (val.startsWith('$') || /^[!?]+$/.test(val)) {
      // NAG / annotation glyphs — skip
    } else {
      tokens.push({ type: 'move', value: val })
    }
  }

  return tokens
}

/**
 * Recursively parse a line (main or variation) from `tokens[state.pos]`.
 * Adds nodes to the tree under `parentNode`.
 * Stops at `varEnd`, `result`, or end of tokens.
 */
function parseLine(tokens, state, parentNode) {
  let currentNode = parentNode

  while (state.pos < tokens.length) {
    const token = tokens[state.pos]

    if (token.type === 'varEnd' || token.type === 'result') {
      break
    }

    if (token.type === 'varStart') {
      state.pos++
      // Variation branches from the position before the last move
      const varParent = currentNode.parent ?? parentNode
      parseLine(tokens, state, varParent)
      if (state.pos < tokens.length && tokens[state.pos].type === 'varEnd') {
        state.pos++ // consume ')'
      }
      continue
    }

    if (token.type === 'comment') {
      // Attach comment to the last played move (not to the root)
      if (currentNode !== parentNode) {
        // Append if multiple comments somehow
        currentNode.comment = currentNode.comment
          ? currentNode.comment + ' ' + token.value
          : token.value
      }
      state.pos++
      continue
    }

    if (token.type === 'moveNumber') {
      state.pos++
      continue
    }

    if (token.type === 'move') {
      const tempChess = new Chess(currentNode.fen)
      let result
      try {
        result = tempChess.move(token.value)
      } catch {
        state.pos++
        continue
      }
      if (!result) {
        state.pos++
        continue
      }
      currentNode = addMove(currentNode, result.san, tempChess.fen())
      state.pos++
      continue
    }

    state.pos++
  }
}

/**
 * Parse a full PGN string into a move tree.
 * Preserves variations (parentheses) and comments (curly braces).
 * Returns the root node.
 */
export function parsePGN(pgn) {
  const startFen = extractStartFen(pgn)
  const tokens = tokenize(pgn)
  const root = createRootNode(startFen)
  parseLine(tokens, { pos: 0 }, root)
  return root
}
