document.addEventListener('DOMContentLoaded', function () {
  var SIZE = 16;
  var CELL = 20;
  var CANVAS_PX = SIZE * CELL; // 320
  var CHECK = 10; // checkerboard sub-square size for transparency display

  var PALETTE = [
    '#000000', '#ffffff', '#9e9e9e', '#4a4a4a',
    '#e53935', '#fb8c00', '#fdd835', '#7cb342',
    '#2e7d32', '#00897b', '#29b6f6', '#1e88e5',
    '#3949ab', '#8e24aa', '#ec407a', '#8d6e63'
  ];

  var canvas = document.getElementById('pixel-canvas');
  var ctx = canvas.getContext('2d');
  var statusEl = document.getElementById('status');
  var paletteEl = document.getElementById('palette');
  var customColorInput = document.getElementById('custom-color');
  var currentColorChip = document.getElementById('current-color-chip');
  var toolDrawBtn = document.getElementById('tool-draw');
  var toolEraseBtn = document.getElementById('tool-erase');
  var clearBtn = document.getElementById('clear-btn');
  var saveBtn = document.getElementById('save-btn');
  var themeToggleBtn = document.getElementById('theme-toggle');

  // grid[i] is a color string ('#rrggbb') or null (transparent). Length 256, row-major.
  var grid = new Array(SIZE * SIZE).fill(null);

  var currentColor = PALETTE[0];
  var currentTool = 'draw'; // 'draw' | 'erase'
  var isDrawing = false;

  var gridLineColor = '';
  var checkerA = '';
  var checkerB = '';
  var cursorColor = '';

  var cursorCol = 0;
  var cursorRow = 0;
  var cursorVisible = false;

  function getCssVar(name) {
    return getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  }

  function refreshThemeColors() {
    gridLineColor = getCssVar('--grid-line') || 'rgba(0,0,0,0.12)';
    checkerA = getCssVar('--checker-a') || '#f0f0f0';
    checkerB = getCssVar('--checker-b') || '#dcdcdc';
    cursorColor = getCssVar('--swatch-selected-ring') || '#1a56db';
  }

  function announce(message) {
    if (statusEl) statusEl.textContent = message;
  }

  function drawCellChecker(context, col, row) {
    var x0 = col * CELL;
    var y0 = row * CELL;
    for (var sy = 0; sy < CELL; sy += CHECK) {
      for (var sx = 0; sx < CELL; sx += CHECK) {
        var subRow = Math.floor((y0 + sy) / CHECK);
        var subCol = Math.floor((x0 + sx) / CHECK);
        context.fillStyle = (subRow + subCol) % 2 === 0 ? checkerA : checkerB;
        context.fillRect(x0 + sx, y0 + sy, CHECK, CHECK);
      }
    }
  }

  function drawCell(index) {
    var row = Math.floor(index / SIZE);
    var col = index % SIZE;
    var x = col * CELL;
    var y = row * CELL;
    var color = grid[index];

    if (color) {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, CELL, CELL);
    } else {
      drawCellChecker(ctx, col, row);
    }

    ctx.strokeStyle = gridLineColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, CELL - 1, CELL - 1);

    if (cursorVisible && row === cursorRow && col === cursorCol) {
      ctx.strokeStyle = cursorColor;
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, CELL - 2, CELL - 2);
    }
  }

  function drawAll() {
    for (var i = 0; i < grid.length; i++) {
      drawCell(i);
    }
  }

  function updateCurrentColorChip() {
    currentColorChip.style.background = currentColor;
  }

  function clearSwatchSelection() {
    var swatches = paletteEl.querySelectorAll('.swatch');
    for (var i = 0; i < swatches.length; i++) {
      swatches[i].classList.remove('selected');
    }
  }

  function updateToolButtons() {
    toolDrawBtn.setAttribute('aria-pressed', currentTool === 'draw' ? 'true' : 'false');
    toolEraseBtn.setAttribute('aria-pressed', currentTool === 'erase' ? 'true' : 'false');
  }

  function selectColor(color, swatchEl) {
    currentColor = color;
    currentTool = 'draw';
    updateToolButtons();
    clearSwatchSelection();
    if (swatchEl) {
      swatchEl.classList.add('selected');
    }
    updateCurrentColorChip();
  }

  function buildPalette() {
    var firstSwatch = null;
    PALETTE.forEach(function (color, i) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'swatch';
      btn.style.background = color;
      btn.setAttribute('aria-label', color);
      btn.dataset.color = color;
      btn.addEventListener('click', function () {
        selectColor(color, btn);
      });
      paletteEl.appendChild(btn);
      if (i === 0) firstSwatch = btn;
    });
    selectColor(PALETTE[0], firstSwatch);
  }

  function paintCell(index) {
    var newVal = currentTool === 'erase' ? null : currentColor;
    if (grid[index] === newVal) return;
    grid[index] = newVal;
    drawCell(index);
  }

  function getCellColRowFromEvent(e) {
    var rect = canvas.getBoundingClientRect();
    var cellW = rect.width / SIZE;
    var cellH = rect.height / SIZE;
    var x = e.clientX - rect.left;
    var y = e.clientY - rect.top;
    var col = Math.floor(x / cellW);
    var row = Math.floor(y / cellH);
    col = Math.max(0, Math.min(SIZE - 1, col));
    row = Math.max(0, Math.min(SIZE - 1, row));
    return { col: col, row: row };
  }

  function getCellIndexFromEvent(e) {
    var cr = getCellColRowFromEvent(e);
    return cr.row * SIZE + cr.col;
  }

  // Paints every cell on the straight line between (col0,row0) and (col1,row1)
  // using Bresenham's line algorithm. Needed because pointermove only reports
  // sampled positions: on a fast drag the pointer can jump more than one cell
  // between two consecutive events, which would otherwise leave gaps.
  function paintLine(col0, row0, col1, row1) {
    var dx = Math.abs(col1 - col0);
    var dy = Math.abs(row1 - row0);
    var sx = col0 < col1 ? 1 : -1;
    var sy = row0 < row1 ? 1 : -1;
    var err = dx - dy;
    var col = col0;
    var row = row0;

    while (true) {
      paintCell(row * SIZE + col);
      if (col === col1 && row === row1) break;
      var e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        col += sx;
      }
      if (e2 < dx) {
        err += dx;
        row += sy;
      }
    }
  }

  var lastCol = null;
  var lastRow = null;

  function endDraw() {
    isDrawing = false;
    lastCol = null;
    lastRow = null;
  }

  canvas.addEventListener('pointerdown', function (e) {
    isDrawing = true;
    canvas.setPointerCapture(e.pointerId);
    var cr = getCellColRowFromEvent(e);
    lastCol = cr.col;
    lastRow = cr.row;
    paintCell(cr.row * SIZE + cr.col);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (!isDrawing) return;
    var cr = getCellColRowFromEvent(e);
    if (lastCol === null) {
      paintCell(cr.row * SIZE + cr.col);
    } else {
      paintLine(lastCol, lastRow, cr.col, cr.row);
    }
    lastCol = cr.col;
    lastRow = cr.row;
  });

  canvas.addEventListener('pointerup', endDraw);
  canvas.addEventListener('pointercancel', endDraw);

  function moveCursor(deltaCol, deltaRow) {
    cursorCol = Math.max(0, Math.min(SIZE - 1, cursorCol + deltaCol));
    cursorRow = Math.max(0, Math.min(SIZE - 1, cursorRow + deltaRow));
    drawAll();
    announce('행 ' + (cursorRow + 1) + ', 열 ' + (cursorCol + 1));
  }

  canvas.addEventListener('focus', function () {
    cursorVisible = true;
    drawAll();
    announce('행 ' + (cursorRow + 1) + ', 열 ' + (cursorCol + 1) + '. 방향키로 이동, Enter나 Space로 칠하기');
  });

  canvas.addEventListener('blur', function () {
    cursorVisible = false;
    drawAll();
  });

  canvas.addEventListener('keydown', function (e) {
    switch (e.key) {
      case 'ArrowUp':
        e.preventDefault();
        moveCursor(0, -1);
        break;
      case 'ArrowDown':
        e.preventDefault();
        moveCursor(0, 1);
        break;
      case 'ArrowLeft':
        e.preventDefault();
        moveCursor(-1, 0);
        break;
      case 'ArrowRight':
        e.preventDefault();
        moveCursor(1, 0);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        paintCell(cursorRow * SIZE + cursorCol);
        announce((currentTool === 'erase' ? '지움' : '칠함') + ', 행 ' + (cursorRow + 1) + ', 열 ' + (cursorCol + 1));
        break;
      default:
        break;
    }
  });

  customColorInput.addEventListener('input', function () {
    currentColor = customColorInput.value;
    currentTool = 'draw';
    updateToolButtons();
    clearSwatchSelection();
    updateCurrentColorChip();
  });

  toolDrawBtn.addEventListener('click', function () {
    currentTool = 'draw';
    updateToolButtons();
  });

  toolEraseBtn.addEventListener('click', function () {
    currentTool = 'erase';
    updateToolButtons();
  });

  clearBtn.addEventListener('click', function () {
    grid.fill(null);
    drawAll();
  });

  saveBtn.addEventListener('click', function () {
    var offscreen = document.createElement('canvas');
    offscreen.width = CANVAS_PX;
    offscreen.height = CANVAS_PX;
    var offCtx = offscreen.getContext('2d');
    offCtx.imageSmoothingEnabled = false;

    for (var i = 0; i < grid.length; i++) {
      var color = grid[i];
      if (!color) continue;
      var row = Math.floor(i / SIZE);
      var col = i % SIZE;
      offCtx.fillStyle = color;
      offCtx.fillRect(col * CELL, row * CELL, CELL, CELL);
    }

    offscreen.toBlob(function (blob) {
      if (!blob) return;
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'pixel-art.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () {
        URL.revokeObjectURL(url);
      }, 1000);
    }, 'image/png');
  });

  // The shared theme-toggle.js script only flips data-theme + localStorage;
  // it doesn't know about this canvas. Re-read the (now-updated) CSS vars
  // and repaint so grid lines / checkerboard match the new theme.
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', function () {
      requestAnimationFrame(function () {
        refreshThemeColors();
        drawAll();
      });
    });
  }

  refreshThemeColors();
  buildPalette();
  updateToolButtons();
  drawAll();
});
