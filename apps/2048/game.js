(function () {
  'use strict';

  var SIZE = 4;
  var BEST_KEY = '2048-best';

  function readBest() {
    try {
      return Number(localStorage.getItem(BEST_KEY)) || 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      localStorage.setItem(BEST_KEY, String(value));
    } catch (e) {}
  }

  var board = createEmptyBoard();
  var score = 0;
  var best = readBest();
  var gameOver = false;
  var won = false;
  var overlayVisible = false;
  var overlayMode = null; // 'win' | 'gameover'

  var mergedSet = new Set(); // "r,c" of cells that resulted from a merge this move
  var newSet = new Set();    // "r,c" of cells that were newly spawned this move

  var boardEl, boardBgEl, boardTilesEl, overlayEl, overlayMessageEl, overlayBtnEl;
  var scoreEl, bestEl, newGameBtn, statusEl;

  function createEmptyBoard() {
    var b = [];
    for (var r = 0; r < SIZE; r++) {
      b.push([0, 0, 0, 0]);
    }
    return b;
  }

  function key(r, c) {
    return r + ',' + c;
  }

  // ---- Core game logic ----------------------------------------------

  function getEmptyCells() {
    var cells = [];
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] === 0) cells.push([r, c]);
      }
    }
    return cells;
  }

  function addRandomTile() {
    var empty = getEmptyCells();
    if (empty.length === 0) return null;
    var pick = empty[Math.floor(Math.random() * empty.length)];
    var value = Math.random() < 0.9 ? 2 : 4;
    board[pick[0]][pick[1]] = value;
    return { r: pick[0], c: pick[1] };
  }

  // Merge a single line of 4 values, where index 0 is the destination-most
  // cell (the direction the tiles are sliding towards).
  function mergeLineValues(values) {
    var filtered = values.filter(function (v) { return v !== 0; });
    var out = [];
    var flags = [];
    var gained = 0;
    var i = 0;
    while (i < filtered.length) {
      if (i + 1 < filtered.length && filtered[i] === filtered[i + 1]) {
        var mergedValue = filtered[i] * 2;
        out.push(mergedValue);
        flags.push(true);
        gained += mergedValue;
        i += 2;
      } else {
        out.push(filtered[i]);
        flags.push(false);
        i += 1;
      }
    }
    while (out.length < SIZE) {
      out.push(0);
      flags.push(false);
    }
    var moved = false;
    for (var j = 0; j < SIZE; j++) {
      if (out[j] !== values[j]) {
        moved = true;
        break;
      }
    }
    return { result: out, flags: flags, gained: gained, moved: moved };
  }

  // Build the 4 lines of coordinates for a given direction. Index 0 of each
  // line is the destination-most cell (i.e. the edge tiles slide towards).
  function buildLines(direction) {
    var lines = [];
    var r, c;
    if (direction === 'left') {
      for (r = 0; r < SIZE; r++) {
        var line = [];
        for (c = 0; c < SIZE; c++) line.push([r, c]);
        lines.push(line);
      }
    } else if (direction === 'right') {
      for (r = 0; r < SIZE; r++) {
        var line2 = [];
        for (c = SIZE - 1; c >= 0; c--) line2.push([r, c]);
        lines.push(line2);
      }
    } else if (direction === 'up') {
      for (c = 0; c < SIZE; c++) {
        var line3 = [];
        for (r = 0; r < SIZE; r++) line3.push([r, c]);
        lines.push(line3);
      }
    } else if (direction === 'down') {
      for (c = 0; c < SIZE; c++) {
        var line4 = [];
        for (r = SIZE - 1; r >= 0; r--) line4.push([r, c]);
        lines.push(line4);
      }
    }
    return lines;
  }

  function applyMove(direction) {
    var lines = buildLines(direction);
    var anyMoved = false;
    var totalGain = 0;
    mergedSet = new Set();

    lines.forEach(function (line) {
      var values = line.map(function (coord) { return board[coord[0]][coord[1]]; });
      var res = mergeLineValues(values);
      if (res.moved) anyMoved = true;
      totalGain += res.gained;
      line.forEach(function (coord, idx) {
        board[coord[0]][coord[1]] = res.result[idx];
        if (res.flags[idx]) mergedSet.add(key(coord[0], coord[1]));
      });
    });

    return { moved: anyMoved, gained: totalGain };
  }

  function boardHasValue(target) {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] >= target) return true;
      }
    }
    return false;
  }

  function isGameOver() {
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        if (board[r][c] === 0) return false;
        if (c < SIZE - 1 && board[r][c] === board[r][c + 1]) return false;
        if (r < SIZE - 1 && board[r][c] === board[r + 1][c]) return false;
      }
    }
    return true;
  }

  function move(direction) {
    if (gameOver || overlayVisible) return;

    var result = applyMove(direction);
    if (!result.moved) return;

    score += result.gained;
    if (score > best) {
      best = score;
      saveBest(best);
    }

    newSet = new Set();
    var spawned = addRandomTile();
    if (spawned) newSet.add(key(spawned.r, spawned.c));

    updateScoreDisplay();
    render();
    announceStatus(result.gained > 0 ? '점수 ' + result.gained + '점 획득, 총점 ' + score + '점' : '이동함, 총점 ' + score + '점');

    if (!won && boardHasValue(2048)) {
      won = true;
      showOverlay('win');
      return;
    }

    if (isGameOver()) {
      gameOver = true;
      showOverlay('gameover');
    }
  }

  // ---- Rendering -------------------------------------------------------

  function buildBoardBackground() {
    boardBgEl.innerHTML = '';
    for (var i = 0; i < SIZE * SIZE; i++) {
      var cell = document.createElement('div');
      cell.className = 'cell-bg';
      boardBgEl.appendChild(cell);
    }
  }

  function fontLenClass(value) {
    var len = String(value).length;
    if (len >= 5) return 'len-5';
    if (len === 4) return 'len-4';
    if (len === 3) return 'len-3';
    return '';
  }

  function render() {
    boardTilesEl.innerHTML = '';
    for (var r = 0; r < SIZE; r++) {
      for (var c = 0; c < SIZE; c++) {
        var value = board[r][c];
        if (value === 0) continue;

        var tile = document.createElement('div');
        tile.className = 'tile';
        var lenClass = fontLenClass(value);
        if (lenClass) tile.classList.add(lenClass);

        if (value > 2048) {
          tile.classList.add('tile-super');
        } else {
          tile.setAttribute('data-value', String(value));
        }

        var k = key(r, c);
        if (mergedSet.has(k)) tile.classList.add('tile-merge');
        if (newSet.has(k)) tile.classList.add('tile-new');

        tile.style.gridColumn = String(c + 1);
        tile.style.gridRow = String(r + 1);
        tile.textContent = String(value);

        boardTilesEl.appendChild(tile);
      }
    }
  }

  function updateScoreDisplay() {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
  }

  function announceStatus(message) {
    if (statusEl) statusEl.textContent = message;
  }

  function showOverlay(mode) {
    overlayVisible = true;
    overlayMode = mode;
    if (mode === 'win') {
      overlayMessageEl.textContent = '2048 달성! 축하합니다!';
      overlayBtnEl.textContent = '계속하기';
    } else {
      overlayMessageEl.textContent = '게임 오버';
      overlayBtnEl.textContent = '다시 시작';
    }
    overlayEl.classList.remove('hidden');
  }

  function hideOverlay() {
    overlayVisible = false;
    overlayMode = null;
    overlayEl.classList.add('hidden');
  }

  function handleOverlayButton() {
    if (overlayMode === 'win') {
      hideOverlay();
    } else {
      initGame();
    }
  }

  // ---- Init / new game ---------------------------------------------

  function initGame() {
    board = createEmptyBoard();
    score = 0;
    gameOver = false;
    won = false;
    mergedSet = new Set();
    newSet = new Set();
    hideOverlay();

    var t1 = addRandomTile();
    var t2 = addRandomTile();
    if (t1) newSet.add(key(t1.r, t1.c));
    if (t2) newSet.add(key(t2.r, t2.c));

    updateScoreDisplay();
    render();
  }

  // ---- Input handling ------------------------------------------------

  var KEY_DIRECTION = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right'
  };

  function handleKeydown(e) {
    var direction = KEY_DIRECTION[e.key];
    if (!direction) return;
    e.preventDefault();
    move(direction);
  }

  var touchStartX = 0;
  var touchStartY = 0;
  var touchTracking = false;
  var SWIPE_THRESHOLD = 30;

  function handleTouchStart(e) {
    if (e.touches.length !== 1) return;
    touchTracking = true;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  }

  function handleTouchMove(e) {
    if (touchTracking) e.preventDefault();
  }

  function handleTouchEnd(e) {
    if (!touchTracking) return;
    touchTracking = false;

    var touch = e.changedTouches[0];
    var dx = touch.clientX - touchStartX;
    var dy = touch.clientY - touchStartY;
    var absX = Math.abs(dx);
    var absY = Math.abs(dy);

    if (Math.max(absX, absY) < SWIPE_THRESHOLD) return;

    var direction;
    if (absX > absY) {
      direction = dx > 0 ? 'right' : 'left';
    } else {
      direction = dy > 0 ? 'down' : 'up';
    }
    move(direction);
  }

  // ---- Bootstrap -------------------------------------------------------

  document.addEventListener('DOMContentLoaded', function () {
    boardEl = document.getElementById('board');
    boardBgEl = document.getElementById('board-bg');
    boardTilesEl = document.getElementById('board-tiles');
    overlayEl = document.getElementById('overlay');
    overlayMessageEl = document.getElementById('overlay-message');
    overlayBtnEl = document.getElementById('overlay-btn');
    scoreEl = document.getElementById('score');
    bestEl = document.getElementById('best');
    newGameBtn = document.getElementById('new-game');
    statusEl = document.getElementById('status');

    buildBoardBackground();

    newGameBtn.addEventListener('click', initGame);
    overlayBtnEl.addEventListener('click', handleOverlayButton);

    document.addEventListener('keydown', handleKeydown);

    boardEl.addEventListener('touchstart', handleTouchStart, { passive: true });
    boardEl.addEventListener('touchmove', handleTouchMove, { passive: false });
    boardEl.addEventListener('touchend', handleTouchEnd);

    bestEl.textContent = String(best);
    initGame();
  });
})();
