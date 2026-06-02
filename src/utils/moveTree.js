let counter = 0

export const STARTING_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'

/**
 * Create the root node (starting position, no move made yet).
 * color=null means "no move led here"; the next move will be white's (1.).
 */
export function createRootNode(fen = STARTING_FEN) {
  return {
    id: `n${counter++}`,
    fen,
    san: null,
    parent: null,
    children: [],
    moveNumber: 0,
    color: null,
    comment: null,
  }
}

/**
 * Add a move to the tree. If the same SAN already exists as a child,
 * returns the existing node (no duplicate). Otherwise creates a new child.
 */
export function addMove(parentNode, san, newFen) {
  const existing = parentNode.children.find(c => c.san === san)
  if (existing) return existing

  // color/moveNumber of the new node:
  //   parent.color === 'w'  → this move is black's, same moveNumber
  //   parent.color === 'b' or null (root) → this move is white's, moveNumber+1
  let newColor, newMoveNumber
  if (parentNode.color === 'w') {
    newColor = 'b'
    newMoveNumber = parentNode.moveNumber
  } else {
    newColor = 'w'
    newMoveNumber = parentNode.moveNumber + 1
  }

  const node = {
    id: `n${counter++}`,
    fen: newFen,
    san,
    parent: parentNode,
    children: [],
    moveNumber: newMoveNumber,
    color: newColor,
    comment: null,
  }

  parentNode.children.push(node)
  return node
}

/** Depth-first search for a node by ID. */
export function findNodeById(root, id) {
  if (root.id === id) return root
  for (const child of root.children) {
    const found = findNodeById(child, id)
    if (found) return found
  }
  return null
}

/**
 * Generate a PGN string from the tree (main line + inline variations).
 * Example: "1. e4 e5 (1... c5 2. d4) 2. Nf3 Nc6"
 */
export function treeToFullPGN(root) {
  return buildPGNLine(root).trim()
}

function buildVariationPGN(varNode) {
  const parts = []
  parts.push(varNode.color === 'w' ? `${varNode.moveNumber}.` : `${varNode.moveNumber}...`)
  parts.push(varNode.san)
  if (varNode.comment) parts.push(`{${varNode.comment}}`)
  const rest = buildPGNLine(varNode)
  if (rest) parts.push(rest)
  return parts.join(' ')
}

function buildPGNLine(parentNode) {
  const parts = []
  let cur = parentNode
  let prevWasVariation = false

  while (cur.children.length > 0) {
    const main = cur.children[0]

    if (main.color === 'w') {
      parts.push(`${main.moveNumber}.`)
    } else if (prevWasVariation) {
      parts.push(`${main.moveNumber}...`)
    }

    parts.push(main.san)
    if (main.comment) parts.push(`{${main.comment}}`)

    prevWasVariation = false
    for (let i = 1; i < cur.children.length; i++) {
      parts.push(`(${buildVariationPGN(cur.children[i])})`)
      prevWasVariation = true
    }

    cur = main
  }

  return parts.join(' ')
}
