import { describe, expect, test } from 'vitest'
import { Chess } from 'chess.js'
import {
  humanOutcome,
  lastMoveAt,
  playMove,
  playUci,
  resign,
  setEval,
  startGame,
  toPgn,
  uciAt,
} from '../src/game/chessGame'

describe('local games', () => {
  test('starts from the standard position with the human colour to move', () => {
    const game = startGame('pippo', 'w')
    expect(game.sans).toHaveLength(0)
    expect(game.fens).toHaveLength(1)
    expect(new Chess(game.fens[0]).turn()).toBe('w')
  })

  test('rejects illegal moves and records legal ones', () => {
    const game = startGame('pippo', 'w')
    expect(playMove(game, { from: 'e2', to: 'e5' })).toBeNull()
    const next = playMove(game, { from: 'e2', to: 'e4' })
    expect(next?.sans).toEqual(['e4'])
    expect(next?.fens).toHaveLength(2)
  })

  test('detects checkmate and refuses further moves', () => {
    let game = startGame('pippo', 'w')
    for (const [from, to] of [
      ['f2', 'f3'],
      ['e7', 'e5'],
      ['g2', 'g4'],
      ['d8', 'h4'],
    ] as const) {
      game = playMove(game, { from, to })!
    }
    expect(game.result).toBe('0-1')
    expect(game.reason).toBe('checkmate')
    expect(humanOutcome(game)).toBe('loss')
    expect(playMove(game, { from: 'a2', to: 'a3' })).toBeNull()
  })

  test('castling, en passant and promotion survive the record', () => {
    let game = startGame('pippo', 'w')
    for (const [from, to] of [
      ['e2', 'e4'],
      ['e7', 'e5'],
      ['g1', 'f3'],
      ['b8', 'c6'],
      ['f1', 'c4'],
      ['g8', 'f6'],
      ['e1', 'g1'],
    ] as const) {
      game = playMove(game, { from, to })!
    }
    const board = new Chess(game.fens.at(-1)!)
    expect(board.get('g1')?.type).toBe('k')
    expect(board.get('f1')?.type).toBe('r')

    let enPassant = startGame('pippo', 'w')
    for (const [from, to] of [
      ['e2', 'e4'],
      ['a7', 'a6'],
      ['e4', 'e5'],
      ['d7', 'd5'],
      ['e5', 'd6'],
    ] as const) {
      enPassant = playMove(enPassant, { from, to })!
    }
    expect(new Chess(enPassant.fens.at(-1)!).get('d5')).toBeUndefined()
    expect(new Chess(enPassant.fens.at(-1)!).get('d6')?.color).toBe('w')

    const promoted = playMove(
      { ...startGame('pippo', 'w'), fens: ['7k/P7/8/8/8/8/8/4K3 w - - 0 1'] },
      { from: 'a7', to: 'a8', promotion: 'n' },
    )
    expect(new Chess(promoted!.fens.at(-1)!).get('a8')?.type).toBe('n')
  })

  test('threefold repetition is a draw', () => {
    let game = startGame('pippo', 'w')
    for (const uci of ['g1f3', 'g8f6', 'f3g1', 'f6g8', 'g1f3', 'g8f6', 'f3g1', 'f6g8']) {
      game = playUci(game, uci)!
    }
    expect(game.result).toBe('1/2-1/2')
    expect(game.reason).toBe('repetition')
  })

  test('stalemate is a draw', () => {
    const game = playMove(
      { ...startGame('pippo', 'w'), fens: ['7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'] },
      { from: 'h8', to: 'a1' },
    )
    expect(game).toBeNull()
    const stalemate = playMove(
      { ...startGame('pippo', 'w'), fens: ['7k/8/6K1/8/8/8/8/5Q2 w - - 0 1'] },
      { from: 'f1', to: 'f7' },
    )
    expect(stalemate?.result).toBe('1/2-1/2')
    expect(stalemate?.reason).toBe('stalemate')
  })

  test('resignation and stored evaluations keep their meaning', () => {
    const game = setEval(startGame('pippo', 'w'), 0, -240)
    expect(game.evals[0]).toBe(-240)
    const resigned = resign({ ...game, humanColor: 'b' })
    expect(resigned.result).toBe('1-0')
    expect(resigned.reason).toBe('resignation')
    expect(resign(resigned)).toBe(resigned)
  })

  test('last move and its UCI string match the record', () => {
    const game = playUci(startGame('pippo', 'w'), 'e2e4')!
    expect(lastMoveAt(game, 1)).toEqual({ from: 'e2', to: 'e4' })
    expect(uciAt(game, 1)).toBe('e2e4')
    expect(lastMoveAt(game, 0)).toBeNull()
  })

  test('PGN export carries both players and the result', () => {
    let game = startGame('bruno', 'w')
    game = playUci(game, 'e2e4')!
    game = playUci(game, 'e7e5')!
    const pgn = toPgn(game, 'Tu', 'Bruno')
    expect(pgn).toContain('[White "Tu"]')
    expect(pgn).toContain('[Black "Bruno"]')
    expect(pgn).toContain('1. e4 e5')
    expect(pgn).toContain('[Result "*"]')
  })
})
