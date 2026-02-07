// Chess Game - Chess.com Style
// Piece Unicode characters
const PIECES = {
    white: { king: '♔', queen: '♕', rook: '♖', bishop: '♗', knight: '♘', pawn: '♙' },
    black: { king: '♚', queen: '♛', rook: '♜', bishop: '♝', knight: '♞', pawn: '♟' }
};

const PIECE_NAMES = ['king', 'queen', 'rook', 'bishop', 'knight', 'pawn'];

// Initial board setup
const INITIAL_BOARD = [
    ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'],
    ['p', 'p', 'p', 'p', 'p', 'p', 'p', 'p'],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['', '', '', '', '', '', '', ''],
    ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P'],
    ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R']
];

class ChessGame {
    constructor() {
        this.board = INITIAL_BOARD.map(row => [...row]);
        this.selectedSquare = null;
        this.validMoves = [];
        this.turn = 'white';
        this.moveHistory = [];
        this.capturedPieces = { white: [], black: [] };
        this.lastMove = null;
        this.kingMoved = { white: false, black: false };
        this.rookMoved = { white: { left: false, right: false }, black: { left: false, right: false } };
        this.enPassantTarget = null;
        this.gameOver = false;
        this.checkStatus = null; // 'white', 'black', or null
        
        this.init();
    }

    init() {
        this.renderBoard();
        this.attachEventListeners();
        this.updateUI();
    }

    getPieceDisplay(piece) {
        if (!piece) return '';
        const color = piece === piece.toUpperCase() ? 'white' : 'black';
        const type = PIECE_NAMES[['k', 'q', 'r', 'b', 'n', 'p'].indexOf(piece.toLowerCase())];
        return PIECES[color][type];
    }

    getPieceColor(piece) {
        if (!piece) return null;
        return piece === piece.toUpperCase() ? 'white' : 'black';
    }

    renderBoard() {
        const board = document.getElementById('chessBoard');
        board.innerHTML = '';
        
        for (let row = 0; row < 8; row++) {
            for (let col = 0; col < 8; col++) {
                const square = document.createElement('div');
                square.className = `square ${(row + col) % 2 === 0 ? 'light' : 'dark'}`;
                square.dataset.row = row;
                square.dataset.col = col;
                
                const piece = this.board[row][col];
                if (piece) {
                    const pieceSpan = document.createElement('span');
                    pieceSpan.className = `piece ${this.getPieceColor(piece)}`;
                    pieceSpan.textContent = this.getPieceDisplay(piece);
                    square.appendChild(pieceSpan);
                }
                
                // Highlight last move
                if (this.lastMove && 
                    ((this.lastMove.from.row === row && this.lastMove.from.col === col) ||
                     (this.lastMove.to.row === row && this.lastMove.to.col === col))) {
                    square.classList.add('last-move');
                }
                
                // Highlight check
                if (this.checkStatus && piece) {
                    const color = this.getPieceColor(piece);
                    const kingPiece = piece.toLowerCase() === 'k';
                    if (kingPiece && ((color === 'white' && this.checkStatus === 'white') || 
                        (color === 'black' && this.checkStatus === 'black'))) {
                        square.classList.add('check');
                    }
                }
                
                // Highlight selected
                if (this.selectedSquare && this.selectedSquare.row === row && this.selectedSquare.col === col) {
                    square.classList.add('selected');
                }
                
                // Highlight valid moves
                if (this.validMoves.some(m => m.row === row && m.col === col)) {
                    const targetPiece = this.board[row][col];
                    square.classList.add(targetPiece ? 'valid-capture' : 'valid-move');
                }
                
                board.appendChild(square);
            }
        }
    }

    getLegalMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];
        
        const color = this.getPieceColor(piece);
        if (color !== this.turn) return [];
        
        const type = piece.toLowerCase();
        let moves = [];
        
        switch (type) {
            case 'p': moves = this.getPawnMoves(row, col); break;
            case 'r': moves = this.getRookMoves(row, col); break;
            case 'n': moves = this.getKnightMoves(row, col); break;
            case 'b': moves = this.getBishopMoves(row, col); break;
            case 'q': moves = this.getQueenMoves(row, col); break;
            case 'k': moves = this.getKingMoves(row, col); break;
        }
        
        // Filter out moves that would put own king in check
        return moves.filter(move => !this.wouldBeInCheck(row, col, move.row, move.col));
    }

    getPawnMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const color = this.getPieceColor(piece);
        const direction = color === 'white' ? -1 : 1;
        const startRow = color === 'white' ? 6 : 1;
        
        // Forward move
        const nextRow = row + direction;
        if (nextRow >= 0 && nextRow < 8 && !this.board[nextRow][col]) {
            moves.push({ row: nextRow, col });
            // Double move from start
            if (row === startRow && !this.board[nextRow + direction][col]) {
                moves.push({ row: nextRow + direction, col });
            }
        }
        
        // Capture diagonally
        for (const dCol of [-1, 1]) {
            const newCol = col + dCol;
            if (newCol >= 0 && newCol < 8) {
                const target = this.board[nextRow]?.[newCol];
                if (target && this.getPieceColor(target) !== color) {
                    moves.push({ row: nextRow, col: newCol });
                }
                // En passant
                if (this.enPassantTarget && this.enPassantTarget.row === nextRow && this.enPassantTarget.col === newCol) {
                    moves.push({ row: nextRow, col: newCol, enPassant: true });
                }
            }
        }
        
        return moves;
    }

    getSlidingMoves(row, col, directions) {
        const moves = [];
        const piece = this.board[row][col];
        const color = this.getPieceColor(piece);
        
        for (const [dRow, dCol] of directions) {
            let newRow = row + dRow;
            let newCol = col + dCol;
            
            while (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                const target = this.board[newRow][newCol];
                if (!target) {
                    moves.push({ row: newRow, col: newCol });
                } else {
                    if (this.getPieceColor(target) !== color) {
                        moves.push({ row: newRow, col: newCol });
                    }
                    break;
                }
                newRow += dRow;
                newCol += dCol;
            }
        }
        return moves;
    }

    getRookMoves(row, col) {
        return this.getSlidingMoves(row, col, [[0, 1], [0, -1], [1, 0], [-1, 0]]);
    }

    getBishopMoves(row, col) {
        return this.getSlidingMoves(row, col, [[1, 1], [1, -1], [-1, 1], [-1, -1]]);
    }

    getQueenMoves(row, col) {
        return [...this.getRookMoves(row, col), ...this.getBishopMoves(row, col)];
    }

    getKnightMoves(row, col) {
        const moves = [];
        const knightMoves = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
        const piece = this.board[row][col];
        const color = this.getPieceColor(piece);
        
        for (const [dRow, dCol] of knightMoves) {
            const newRow = row + dRow;
            const newCol = col + dCol;
            if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                const target = this.board[newRow][newCol];
                if (!target || this.getPieceColor(target) !== color) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        }
        return moves;
    }

    getKingMoves(row, col) {
        const moves = [];
        const piece = this.board[row][col];
        const color = this.getPieceColor(piece);
        const kingMoves = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
        
        for (const [dRow, dCol] of kingMoves) {
            const newRow = row + dRow;
            const newCol = col + dCol;
            if (newRow >= 0 && newRow < 8 && newCol >= 0 && newCol < 8) {
                const target = this.board[newRow][newCol];
                if (!target || this.getPieceColor(target) !== color) {
                    moves.push({ row: newRow, col: newCol });
                }
            }
        }
        
        // Castling
        const kingRow = color === 'white' ? 7 : 0;
        if (row === kingRow && col === 4 && !this.kingMoved[color]) {
            // Kingside castling
            if (!this.rookMoved[color].right && 
                !this.board[kingRow][5] && !this.board[kingRow][6] &&
                !this.isSquareAttacked(kingRow, 4, color) &&
                !this.isSquareAttacked(kingRow, 5, color) &&
                !this.isSquareAttacked(kingRow, 6, color)) {
                moves.push({ row: kingRow, col: 6, castling: 'kingside' });
            }
            // Queenside castling
            if (!this.rookMoved[color].left &&
                !this.board[kingRow][1] && !this.board[kingRow][2] && !this.board[kingRow][3] &&
                !this.isSquareAttacked(kingRow, 4, color) &&
                !this.isSquareAttacked(kingRow, 3, color) &&
                !this.isSquareAttacked(kingRow, 2, color)) {
                moves.push({ row: kingRow, col: 2, castling: 'queenside' });
            }
        }
        
        return moves;
    }

    wouldBeInCheck(fromRow, fromCol, toRow, toCol) {
        const piece = this.board[fromRow][fromCol];
        const captured = this.board[toRow][toCol];
        const color = this.getPieceColor(piece);
        
        this.board[toRow][toCol] = piece;
        this.board[fromRow][fromCol] = '';
        
        const inCheck = this.isKingInCheck(color);
        
        this.board[fromRow][fromCol] = piece;
        this.board[toRow][toCol] = captured;
        
        return inCheck;
    }

    isKingInCheck(color) {
        let kingPos = null;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && piece.toLowerCase() === 'k' && this.getPieceColor(piece) === color) {
                    kingPos = { row: r, col: c };
                    break;
                }
            }
            if (kingPos) break;
        }
        if (!kingPos) return false;
        return this.isSquareAttacked(kingPos.row, kingPos.col, color);
    }

    isSquareAttacked(row, col, byColor) {
        const opponent = byColor === 'white' ? 'black' : 'white';
        
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && this.getPieceColor(piece) === opponent) {
                    const moves = this.getRawMoves(r, c);
                    if (moves.some(m => m.row === row && m.col === col)) {
                        return true;
                    }
                }
            }
        }
        return false;
    }

    getRawMoves(row, col) {
        const piece = this.board[row][col];
        if (!piece) return [];
        const type = piece.toLowerCase();
        switch (type) {
            case 'p': return this.getPawnMoves(row, col);
            case 'r': return this.getRookMoves(row, col);
            case 'n': return this.getKnightMoves(row, col);
            case 'b': return this.getBishopMoves(row, col);
            case 'q': return this.getQueenMoves(row, col);
            case 'k': return this.getKingMoves(row, col).filter(m => !m.castling);
        }
        return [];
    }

    movePiece(fromRow, fromCol, toRow, toCol, moveData = {}) {
        const piece = this.board[fromRow][fromCol];
        const targetPiece = this.board[toRow][toCol];
        const color = this.getPieceColor(piece);
        
        // Capture
        let captured = targetPiece;
        if (moveData.enPassant) {
            const epRow = color === 'white' ? toRow + 1 : toRow - 1;
            captured = this.board[epRow][toCol];
            this.board[epRow][toCol] = '';
        }
        
        if (captured) {
            this.capturedPieces[color].push(captured);
        }
        
        // Castling
        if (moveData.castling) {
            const kingCol = 4;
            const rookCol = moveData.castling === 'kingside' ? 7 : 0;
            const newRookCol = moveData.castling === 'kingside' ? 5 : 3;
            this.board[toRow][newRookCol] = this.board[toRow][rookCol];
            this.board[toRow][rookCol] = '';
        }
        
        // En passant
        this.enPassantTarget = null;
        if (piece.toLowerCase() === 'p' && Math.abs(fromRow - toRow) === 2) {
            this.enPassantTarget = { row: (fromRow + toRow) / 2, col: toCol };
        }
        
        // Move piece
        this.board[toRow][toCol] = piece;
        this.board[fromRow][fromCol] = '';
        
        // Pawn promotion (simplified - promote to queen)
        if (piece.toLowerCase() === 'p' && (toRow === 0 || toRow === 7)) {
            this.board[toRow][toCol] = color === 'white' ? 'Q' : 'q';
        }
        
        // Track king/rook movement
        if (piece.toLowerCase() === 'k') {
            this.kingMoved[color] = true;
        }
        if (piece.toLowerCase() === 'r') {
            if (fromCol === 0) this.rookMoved[color].left = true;
            if (fromCol === 7) this.rookMoved[color].right = true;
        }
        
        this.lastMove = { from: { row: fromRow, col: fromCol }, to: { row: toRow, col: toCol } };
        this.moveHistory.push({ from: { row: fromRow, col: fromCol }, to: { row: toRow, col: toCol }, piece, captured, castling: moveData.castling });
        
        this.turn = this.turn === 'white' ? 'black' : 'white';
        this.checkStatus = null;
        if (this.isKingInCheck(this.turn)) {
            this.checkStatus = this.turn;
            if (this.isCheckmate()) {
                this.gameOver = true;
            }
        } else if (this.isStalemate()) {
            this.gameOver = true;
        }
    }

    isCheckmate() {
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && this.getPieceColor(piece) === this.turn) {
                    if (this.getLegalMoves(r, c).length > 0) return false;
                }
            }
        }
        return true;
    }

    isStalemate() {
        if (this.checkStatus) return false;
        for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
                const piece = this.board[r][c];
                if (piece && this.getPieceColor(piece) === this.turn) {
                    if (this.getLegalMoves(r, c).length > 0) return false;
                }
            }
        }
        return true;
    }

    undoMove() {
        if (this.moveHistory.length === 0) return;
        
        const last = this.moveHistory.pop();
        const { from, to, piece, captured, castling } = last;
        const color = this.getPieceColor(piece);
        const opponentColor = color === 'white' ? 'black' : 'white';
        
        this.board[from.row][from.col] = piece;
        this.board[to.row][to.col] = captured || '';
        
        if (castling) {
            const kingRow = color === 'white' ? 7 : 0;
            if (castling === 'kingside') {
                this.board[kingRow][7] = color === 'white' ? 'R' : 'r';
                this.board[kingRow][5] = '';
            } else {
                this.board[kingRow][0] = color === 'white' ? 'R' : 'r';
                this.board[kingRow][3] = '';
            }
        }
        
        if (captured) {
            this.capturedPieces[opponentColor].pop();
        }
        
        this.turn = color; // Back to player who made the move
        this.gameOver = false;
        this.checkStatus = null;
        this.lastMove = this.moveHistory.length > 0 ? this.moveHistory[this.moveHistory.length - 1] : null;
        
        this.selectedSquare = null;
        this.validMoves = [];
        this.renderBoard();
        this.updateUI();
    }

    newGame() {
        this.board = INITIAL_BOARD.map(row => [...row]);
        this.selectedSquare = null;
        this.validMoves = [];
        this.turn = 'white';
        this.moveHistory = [];
        this.capturedPieces = { white: [], black: [] };
        this.lastMove = null;
        this.kingMoved = { white: false, black: false };
        this.rookMoved = { white: { left: false, right: false }, black: { left: false, right: false } };
        this.enPassantTarget = null;
        this.gameOver = false;
        this.checkStatus = null;
        
        this.renderBoard();
        this.updateUI();
    }

    handleSquareClick(row, col) {
        if (this.gameOver) return;
        
        row = parseInt(row);
        col = parseInt(col);
        
        const piece = this.board[row][col];
        const isValidMove = this.validMoves.some(m => m.row === row && m.col === col);
        
        if (isValidMove && this.selectedSquare) {
            const moveData = this.validMoves.find(m => m.row === row && m.col === col);
            this.movePiece(this.selectedSquare.row, this.selectedSquare.col, row, col, moveData);
            this.selectedSquare = null;
            this.validMoves = [];
            this.renderBoard();
            this.updateUI();
            return;
        }
        
        if (piece && this.getPieceColor(piece) === this.turn) {
            this.selectedSquare = { row, col };
            this.validMoves = this.getLegalMoves(row, col);
        } else {
            this.selectedSquare = null;
            this.validMoves = [];
        }
        
        this.renderBoard();
    }

    updateUI() {
        document.getElementById('turnIndicator').textContent = 
            this.gameOver ? 
                (this.checkStatus ? `كش ملك! فوز ${this.checkStatus === 'white' ? 'الأسود' : 'الأبيض'}` : 'تعادل - لا توجد نقلات قانونية') :
                `دور ${this.turn === 'white' ? 'الأبيض' : 'الأسود'}`;
        
        document.getElementById('gameStatus').textContent = 
            this.gameOver ? 
                (this.checkStatus ? 'انتهت اللعبة - كش ملك' : 'تعادل') : 
                (this.checkStatus ? 'كش!' : 'جاري اللعب');
        
        document.getElementById('undoBtn').disabled = this.moveHistory.length === 0 || this.gameOver;
        
        // Captured pieces
        document.getElementById('capturedBlack').textContent = 
            this.capturedPieces.black.map(p => this.getPieceDisplay(p)).join(' ');
        document.getElementById('capturedWhite').textContent = 
            this.capturedPieces.white.map(p => this.getPieceDisplay(p)).join(' ');
        
        // Move history
        const movesList = document.getElementById('movesList');
        movesList.innerHTML = '';
        this.moveHistory.forEach((move, i) => {
            const div = document.createElement('div');
            div.className = 'move-item';
            const from = String.fromCharCode(97 + move.from.col) + (8 - move.from.row);
            const to = String.fromCharCode(97 + move.to.col) + (8 - move.to.row);
            div.textContent = `${i + 1}. ${from} → ${to}`;
            movesList.appendChild(div);
        });
    }

    attachEventListeners() {
        document.getElementById('chessBoard').addEventListener('click', (e) => {
            const square = e.target.closest('.square');
            if (square) {
                this.handleSquareClick(square.dataset.row, square.dataset.col);
            }
        });
        
        document.getElementById('newGameBtn').addEventListener('click', () => this.newGame());
        document.getElementById('undoBtn').addEventListener('click', () => this.undoMove());
    }
}

// Start game
document.addEventListener('DOMContentLoaded', () => {
    window.chessGame = new ChessGame();
});
