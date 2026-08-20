(function () {
  'use strict';

  var SIZE = 4;
  var STORAGE_BEST = '2048-best';
  var STORAGE_THEME = 'theme';
  var SWIPE_THRESHOLD = 30;

  var boardEl = document.getElementById('board');
  var boardWrapEl = document.querySelector('.board-wrap');
  var scoreEl = document.getElementById('score');
  var bestEl = document.getElementById('best');
  var overlayEl = document.getElementById('overlay');
  var overlayMessageEl = document.getElementById('overlay-message');
  var overlayContinueBtn = document.getElementById('overlay-continue');
  var overlayRestartBtn = document.getElementById('overlay-restart');
  var newGameBtn = document.getElementById('new-game');
  var themeToggleBtn = document.getElementById('theme-toggle');

  var board = [];
  var score = 0;
  var best = 0;
  var gameOver = false;
  var winTileAchieved = false;
  var inputLocked = false;

  // ---- persistence ----

  function loadBest() {
    var stored = localStorage.getItem(STORAGE_BEST);
    var n = stored ? parseInt(stored, 10) : 0;
    return isNaN(n) ? 0 : n;
  }

  function saveBest() {
    localStorage.setItem(STORAGE_BEST, String(best));
  }

  // ---- board helpers ----

  function createEmptyBoard() {
    var b = [];
    for (var r = 0; r < SIZE; r++) {
      b.push([0, 0, 0, 0]);
    }
    return b;
  }

  function getEmptyCells(b) {
    var cells = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (b[r][c] === 0) cells.push([r, c]);
      }
    }
    return cells;
  }

  function addRandomTile(b) {
    var empty = getEmptyCells(b);
    if (empty.length === 0) return null;
    var pick = empty[Math.floor(Math.random() * empty.length)];
    var value = Math.random() < 0.9 ? 2 : 4;
    b[pick[0]][pick[1]] = value;
    return pick;
  }

  function transpose(b) {
    var res = createEmptyBoard();
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        res[c][r] = b[r][c];
      }
    }
    return res;
  }

  function reverseRows(b) {
    return b.map(function (row) {
      return row.slice().reverse();
    });
  }

  // ---- core move/merge logic (always operates as "move left") ----

  function moveRowLeft(row) {
    var original = row.slice();
    var filtered = [];
    var i;
    for (i = 0; i < row.length; i++) {
      if (row[i] !== 0) filtered.push(row[i]);
    }

    var result = [];
    var mergedFlags = [];
    var gained = 0;
    i = 0;
    while (i < filtered.length) {
      if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
        var merged = filtered[i] * 2;
        result.push(merged);
        mergedFlags.push(true);
        gained += merged;
        i += 2;
      } else {
        result.push(filtered[i]);
        mergedFlags.push(false);
        i += 1;
      }
    }
    while (result.length < SIZE) {
      result.push(0);
      mergedFlags.push(false);
    }

    var moved = false;
    for (var k = 0; k < SIZE; k++) {
      if (result[k] !== original[k]) {
        moved = true;
        break;
      }
    }

    return { row: result, merged: mergedFlags, moved: moved, gained: gained };
  }

  function moveLeft(b) {
    var moved = false;
    var gained = 0;
    var newBoard = [];
    var mergedBoard = [];
    for (var r = 0; r < SIZE; r++) {
      var res = moveRowLeft(b[r]);
      newBoard.push(res.row);
      mergedBoard.push(res.merged);
      if (res.moved) moved = true;
      gained += res.gained;
    }
    return { board: newBoard, merged: mergedBoard, moved: moved, gained: gained };
  }

  function move(direction) {
    if (gameOver || inputLocked) return;

    var working = board.map(function (row) {
      return row.slice();
    });
    var transformed = false;
    var reversed = false;

    if (direction === 'up' || direction === 'down') {
      working = transpose(working);
      transformed = true;
    }
    if (direction === 'right' || direction === 'down') {
      working = reverseRows(working);
      reversed = true;
    }

    var result = moveLeft(working);
    if (!result.moved) return;

    var newBoard = result.board;
    var mergedBoard = result.merged;

    if (reversed) {
      newBoard = reverseRows(newBoard);
      mergedBoard = reverseRows(mergedBoard);
    }
    if (transformed) {
      newBoard = transpose(newBoard);
      mergedBoard = transpose(mergedBoard);
    }

    board = newBoard;
    score += result.gained;
    if (score > best) {
      best = score;
      saveBest();
    }

    var newTilePos = addRandomTile(board);

    var justWon = checkWin();
    checkGameOver(justWon);

    render(newTilePos, mergedBoard);
  }

  // ---- win / game-over detection ----

  function checkWin() {
    if (winTileAchieved) return false;
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] >= 2048) {
          winTileAchieved = true;
          showOverlay('2048 달성! 축하합니다!', true);
          return true;
        }
      }
    }
    return false;
  }

  function hasAvailableMoves(b) {
    if (getEmptyCells(b).length > 0) return true;
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var v = b[r][c];
        if (c + 1 < SIZE && b[r][c + 1] === v) return true;
        if (r + 1 < SIZE && b[r + 1][c] === v) return true;
      }
    }
    return false;
  }

  function checkGameOver(skipOverlay) {
    if (!hasAvailableMoves(board)) {
      gameOver = true;
      if (!skipOverlay) {
        showOverlay('게임 오버', false);
      }
    }
  }

  // ---- overlay ----

  function showOverlay(message, showContinue) {
    overlayMessageEl.textContent = message;
    overlayContinueBtn.classList.toggle('hidden', !showContinue);
    overlayEl.classList.remove('hidden');
    inputLocked = true;
  }

  function hideOverlay() {
    overlayEl.classList.add('hidden');
    inputLocked = false;
  }

  // ---- rendering ----

  function render(newTilePos, mergedBoard) {
    boardEl.innerHTML = '';
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var value = board[r][c];
        var cell = document.createElement('div');
        cell.className = 'cell';

        if (value !== 0) {
          var tile = document.createElement('div');
          var dataValue = value > 2048 ? '2048+' : String(value);
          tile.className = 'tile';
          tile.setAttribute('data-value', dataValue);
          tile.textContent = String(value);

          var len = String(value).length;
          if (len === 3) {
            tile.classList.add('tile-len-3');
          } else if (len >= 4) {
            tile.classList.add('tile-len-4');
          }

          if (newTilePos && newTilePos[0] === r && newTilePos[1] === c) {
            tile.classList.add('tile-new');
          }
          if (mergedBoard && mergedBoard[r][c]) {
            tile.classList.add('tile-merged');
          }

          cell.appendChild(tile);
        }

        boardEl.appendChild(cell);
      }
    }

    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
  }

  // ---- game lifecycle ----

  function newGame() {
    board = createEmptyBoard();
    score = 0;
    gameOver = false;
    winTileAchieved = false;
    hideOverlay();
    addRandomTile(board);
    addRandomTile(board);
    render(null, null);
  }

  // ---- input: keyboard ----

  var KEY_DIRECTIONS = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right'
  };

  document.addEventListener('keydown', function (e) {
    var direction = KEY_DIRECTIONS[e.key];
    if (!direction) return;
    e.preventDefault();
    move(direction);
  });

  // ---- input: touch swipe ----

  var touchStartX = 0;
  var touchStartY = 0;
  var touchActive = false;

  if (boardWrapEl) {
    boardWrapEl.addEventListener('touchstart', function (e) {
      if (e.touches.length !== 1) return;
      touchStartX = e.touches[0].clientX;
      touchStartY = e.touches[0].clientY;
      touchActive = true;
    }, { passive: true });

    boardWrapEl.addEventListener('touchmove', function (e) {
      if (!touchActive) return;
      e.preventDefault();
    }, { passive: false });

    boardWrapEl.addEventListener('touchend', function (e) {
      if (!touchActive) return;
      touchActive = false;

      var touch = e.changedTouches[0];
      var dx = touch.clientX - touchStartX;
      var dy = touch.clientY - touchStartY;

      if (Math.abs(dx) < SWIPE_THRESHOLD && Math.abs(dy) < SWIPE_THRESHOLD) return;

      if (Math.abs(dx) > Math.abs(dy)) {
        move(dx > 0 ? 'right' : 'left');
      } else {
        move(dy > 0 ? 'down' : 'up');
      }
    });

    boardWrapEl.addEventListener('touchcancel', function () {
      touchActive = false;
    });
  }

  // ---- buttons ----

  newGameBtn.addEventListener('click', newGame);
  overlayRestartBtn.addEventListener('click', newGame);
  overlayContinueBtn.addEventListener('click', function () {
    hideOverlay();
    // Edge case: the winning move may also have been the last possible move
    // (board full, no merges left). Reveal the game-over overlay right away
    // instead of leaving the player stuck on a frozen board with no message.
    if (gameOver) {
      showOverlay('게임 오버', false);
    }
  });

  // ---- theme toggle (self-contained copy of the blog's theme-toggle logic) ----

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', function () {
      var current = document.documentElement.getAttribute('data-theme');
      var next = current === 'dark' ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      localStorage.setItem(STORAGE_THEME, next);
    });
  }

  // ---- init ----

  best = loadBest();
  newGame();
})();
