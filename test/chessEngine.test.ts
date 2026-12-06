import {describe, expect, it} from 'vitest';
import {
  createInitialBoard,
  getAiMove,
  getPieceAt,
  getValidMoves,
} from '../chessEngine';
import type {ChessPiece, PieceColor, PieceType} from '../types';

let seq = 0;
function piece(
  type: PieceType,
  color: PieceColor,
  row: number,
  col: number,
  alive = true,
): ChessPiece {
  return {
    id: `t_${type}_${color}_${seq++}`,
    type,
    color,
    row,
    col,
    alive,
    perks: [],
    maxHp: 100,
    currentHp: 100,
    kills: 0,
  };
}

function targets(moves: {row: number; col: number}[]) {
  return moves.map((m) => `${m.row},${m.col}`).sort();
}

describe('createInitialBoard', () => {
  it('places 32 pieces in the standard arrangement', () => {
    const board = createInitialBoard(1);
    expect(board).toHaveLength(32);
    expect(board.filter((p) => p.color === 'white')).toHaveLength(16);
    expect(board.filter((p) => p.color === 'black')).toHaveLength(16);
    expect(getPieceAt(board, 7, 4)?.type).toBe('king');
    expect(getPieceAt(board, 7, 3)?.type).toBe('queen');
    expect(getPieceAt(board, 0, 4)?.type).toBe('king');
    expect(getPieceAt(board, 0, 0)?.type).toBe('rook');
    for (let c = 0; c < 8; c++) {
      expect(getPieceAt(board, 6, c)?.type).toBe('pawn');
      expect(getPieceAt(board, 1, c)?.type).toBe('pawn');
    }
  });

  it('scales black HP with level and leaves white HP fixed', () => {
    const l1 = createInitialBoard(1);
    const l2 = createInitialBoard(2);
    const l3 = createInitialBoard(3);
    const blackBack = (b: ChessPiece[]) => getPieceAt(b, 0, 0)!.maxHp;
    const blackPawn = (b: ChessPiece[]) => getPieceAt(b, 1, 0)!.maxHp;
    expect(blackBack(l1)).toBe(110);
    expect(blackPawn(l1)).toBe(90);
    expect(blackBack(l2)).toBe(143);
    expect(blackPawn(l2)).toBe(117);
    expect(blackBack(l3)).toBe(182);
    expect(blackPawn(l3)).toBe(149);
    expect(getPieceAt(l3, 7, 0)!.maxHp).toBe(120);
    expect(getPieceAt(l3, 6, 0)!.maxHp).toBe(100);
  });
});

describe('pawn moves', () => {
  it('offers one and two squares from the start rank, no captures on an empty diagonal', () => {
    const board = createInitialBoard(1);
    const pawn = getPieceAt(board, 6, 3)!;
    const moves = getValidMoves(pawn, board);
    expect(targets(moves)).toEqual(['4,3', '5,3']);
    expect(moves.every((m) => !m.isCapture)).toBe(true);
  });

  it('blocks forward motion against any piece directly ahead', () => {
    const pawn = piece('pawn', 'white', 4, 4);
    const blocker = piece('pawn', 'black', 3, 4);
    const moves = getValidMoves(pawn, [pawn, blocker]);
    expect(moves).toHaveLength(0);
  });

  it('captures diagonally only onto enemy pieces', () => {
    const pawn = piece('pawn', 'white', 4, 4);
    const enemy = piece('knight', 'black', 3, 5);
    const friend = piece('knight', 'white', 3, 3);
    const moves = getValidMoves(pawn, [pawn, enemy, friend]);
    expect(targets(moves)).toEqual(['3,4', '3,5']);
    expect(moves.find((m) => m.col === 5)?.isCapture).toBe(true);
    expect(moves.find((m) => m.col === 4)?.isCapture).toBe(false);
  });

  it('moves black pawns toward increasing rows', () => {
    const pawn = piece('pawn', 'black', 1, 2);
    const moves = getValidMoves(pawn, [pawn]);
    expect(targets(moves)).toEqual(['2,2', '3,2']);
  });

  it('gives a pawn off its start rank only the single step', () => {
    const pawn = piece('pawn', 'white', 5, 0);
    expect(targets(getValidMoves(pawn, [pawn]))).toEqual(['4,0']);
  });
});

describe('knight, king, and sliding pieces', () => {
  it('knight on the initial board reaches exactly its two free squares', () => {
    const board = createInitialBoard(1);
    const knight = getPieceAt(board, 7, 1)!;
    expect(targets(getValidMoves(knight, board))).toEqual(['5,0', '5,2']);
  });

  it('bishop hemmed in by its own pawns has no moves at start', () => {
    const board = createInitialBoard(1);
    const bishop = getPieceAt(board, 7, 2)!;
    expect(getValidMoves(bishop, board)).toHaveLength(0);
  });

  it('rook rays stop at blockers and include the first enemy as a capture', () => {
    const rook = piece('rook', 'white', 4, 4);
    const enemy = piece('pawn', 'black', 4, 6);
    const friend = piece('pawn', 'white', 2, 4);
    const moves = getValidMoves(rook, [rook, enemy, friend]);
    const t = targets(moves);
    expect(t).toContain('4,5');
    expect(t).toContain('4,6');
    expect(t).not.toContain('4,7');
    expect(t).toContain('3,4');
    expect(t).not.toContain('2,4');
    expect(moves.find((m) => m.row === 4 && m.col === 6)?.isCapture).toBe(true);
    expect(t).toContain('7,4');
    expect(t).toContain('4,0');
  });

  it('queen alone on an open board has 27 moves', () => {
    const queen = piece('queen', 'black', 4, 4);
    expect(getValidMoves(queen, [queen])).toHaveLength(27);
  });

  it('king steps one square in any direction, clipped by the board edge', () => {
    const center = piece('king', 'white', 4, 4);
    expect(getValidMoves(center, [center])).toHaveLength(8);
    const corner = piece('king', 'white', 0, 0);
    expect(targets(getValidMoves(corner, [corner]))).toEqual(['0,1', '1,0', '1,1']);
  });

  it('a dead piece has no moves and does not occupy its square', () => {
    const dead = piece('queen', 'black', 4, 4, false);
    expect(getValidMoves(dead, [dead])).toHaveLength(0);
    const pawn = piece('pawn', 'white', 5, 4);
    const corpse = piece('pawn', 'black', 4, 4, false);
    expect(getPieceAt([pawn, corpse], 4, 4)).toBeUndefined();
    expect(targets(getValidMoves(pawn, [pawn, corpse]))).toEqual(['4,4']);
  });
});

describe('getAiMove', () => {
  it('takes the capture when one is available', () => {
    const blackPawn = piece('pawn', 'black', 3, 3);
    const whiteQueen = piece('queen', 'white', 4, 4);
    const move = getAiMove([blackPawn, whiteQueen]);
    expect(move).not.toBeNull();
    expect(move!.piece).toBe(blackPawn);
    expect(move!.target).toEqual({row: 4, col: 4, isCapture: true});
  });

  it('returns a legal move for the initial board', () => {
    const board = createInitialBoard(1);
    const move = getAiMove(board);
    expect(move).not.toBeNull();
    expect(move!.piece.color).toBe('black');
    const legal = getValidMoves(move!.piece, board);
    expect(
      legal.some(
        (m) => m.row === move!.target.row && m.col === move!.target.col,
      ),
    ).toBe(true);
  });

  it('returns null when black has no living pieces', () => {
    const white = piece('king', 'white', 7, 4);
    expect(getAiMove([white])).toBeNull();
  });
});
