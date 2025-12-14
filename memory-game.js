// memory-game.js
import { ShapeCard } from './shapecard.js';
import { db } from './firebase.js';
import { collection, addDoc, getDocs, serverTimestamp } from 'firebase/firestore';
import { parseSize, cardsMatch } from "./utils.js";


/**
 - Uses <shape-card> element.
 - Takes board dimensions (rows x columns).
 - Behaves as a memory game with pairs of cards.
 */
const template = document.createElement('template');

template.innerHTML = `
  <style>
    :host {
      display: block;
      height: 100vh;   /* full viewport height */
      width: 100vw;    /* full viewport width */
    }

    .game {
      height: 100%;
      width: 100%;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      align-items: center;
      padding: 1rem;
      box-sizing: border-box;
    }

    .status-bar {
      width: 100%;
      max-width: none;
      display: flex;
      justify-content: space-between;
      font-size: 1.2rem;
    }

    .board {
      flex: 1;               
      width: 100%;
      display: grid;
      place-items: center;
      gap: 0.5rem;
    }

    shape-card {
        width: var(--card-width);
        height: var(--card-height);
        --card-width: 100px;
        --card-height: 100px;
    }


    .message {
      text-align: center;
      font-size: 1.1rem;
      margin-top: 0.5rem;
    }

    .controls {
      margin-top: 14px;
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
    }

    .controls button {
      padding: 8px 12px;
      border: 1px solid #bbb;
      background: #f5f5f5;
      cursor: pointer;
    }

    .controls button:hover {
      background: #eee;
    }

    .avg {
      font-size: 0.95rem;
    }

  </style>

  <div class="game">
    <div class="status-bar">
      <span>Moves: <strong id="moves">0</strong></span>
      <button type="button" id="reset">Reset</button>
    </div>
    <div class="board" role="grid"></div>
    <div class="message" aria-live="polite"></div>

    <div class="controls">
      <button type="button" id="avgBtn">Show average clicks</button>
      <div class="avg" aria-live="polite"></div>
    </div>
  </div>
`;

class MemoryGame extends HTMLElement {
  static observedAttributes = ['size'];

  constructor() {
    super();

    this._rows = 0;
    this._cols = 0;
    this._totalPairs = 0;
    this._moves = 0;
    this._matchedPairs = 0;
    this._flippedCards = [];
    this._clicks = 0;
    this._isBusy = false;

    this.attachShadow({ mode: 'open' });
    this.shadowRoot.appendChild(template.content.cloneNode(true));

    this._boardEl = this.shadowRoot.querySelector('.board');
    this._movesEl = this.shadowRoot.querySelector('#moves');
    this._messageEl = this.shadowRoot.querySelector('.message');
    this._resetBtn = this.shadowRoot.querySelector('#reset');

    // Bind handlers once so I can add/remove listeners cleanly
    this._onBoardClick = this._handleBoardClick.bind(this);
    this._onResetClick = this.reset.bind(this);

    this._avgBtn = null;
    this._avgOut = null;
    this._onAvgClick = this._showAverageClicks.bind(this);

  }

  connectedCallback() {
    // Initialises the board based on size attribute
    this._initFromSizeAttribute();
    this._avgBtn = this.shadowRoot.querySelector('#avgBtn');
    this._avgOut = this.shadowRoot.querySelector('.avg');

    this._avgBtn.addEventListener('click', this._onAvgClick);


    this._boardEl.addEventListener('click', this._onBoardClick);
    this._resetBtn.addEventListener('click', this._onResetClick);
  }

  disconnectedCallback() {
    this._boardEl.removeEventListener('click', this._onBoardClick);
    this._resetBtn.removeEventListener('click', this._onResetClick);
    this._avgBtn?.removeEventListener('click', this._onAvgClick);
  }

  attributeChangedCallback(name, _oldVal, _newVal) {
    if (name === 'size' && this.isConnected) {
      this._initFromSizeAttribute();
    }
  }


    // Parses the size attribute ("rowsxcols") and initialises the board

  _initFromSizeAttribute() {
    const sizeAttr = this.getAttribute('size') ?? '2x2';
    const { rows, cols } = parseSize(sizeAttr);

    if ((rows * cols) % 2 !== 0) {
      throw new Error(
        `Board size "${sizeAttr}" is invalid: rows * columns must be even to form pairs.`
      );
    }

    this._rows = rows;
    this._cols = cols;
    this._totalPairs = (rows * cols) / 2;

    this._buildBoard();
  }

   //Builds board using ShapeCard.getUniqueRandomCardsAsHTML

  _buildBoard() {
    this._clicks = 0;
    this._moves = 0;
    this._matchedPairs = 0;
    this._flippedCards = [];
    this._isBusy = false;
    this._updateMoves();
    this._setMessage('Find all matching pairs!');

    if (this._avgOut) this._avgOut.textContent = '';

    const totalCards = this._rows * this._cols;
    const pairCount = totalCards / 2;

    // Generates HTML for shape-card elements
    const cardsHTML = ShapeCard.getUniqueRandomCardsAsHTML(pairCount, true);
    this._boardEl.innerHTML = cardsHTML;

    // Configures board grid to match columns
    this._boardEl.style.gridTemplateColumns = `repeat(${this._cols}, auto)`;

    //Marks all cards with a data attribute to use later
    this._boardEl.querySelectorAll('shape-card').forEach((card) => {
      card.dataset.matched = 'false';
    });
  }

   //Handles the click events on the board, with event delegation.

  _handleBoardClick(event) {
    if (this._isBusy) {
      return;
    }

    const card = MemoryGame._getShapeCardFromEvent(event);
    if (!card) {
      return;
    }

    if (card.dataset.matched === 'true') {
      return; // already matched pair
    }

    if (card.isFaceUp()) {
      return; // ignore clicks on already face-up cards
    }

    this._clicks++;
    card.flip();
    this._flippedCards.push(card);

    if (this._flippedCards.length === 2) {
      this._moves++;
      this._updateMoves();
      void this._checkPair();
    }
  }


   //Checks if two flipped cards form a matching pair.
   
  async _checkPair() {
    const [first, second] = this._flippedCards;

    const isMatch = cardsMatch(
      { type: first.getAttribute("type"), colour: first.getAttribute("colour") },
      { type: second.getAttribute("type"), colour: second.getAttribute("colour") }
    );

    if (isMatch) {
      first.dataset.matched = 'true';
      second.dataset.matched = 'true';

      this._flippedCards = [];
      this._matchedPairs++;

      if (this._matchedPairs === this._totalPairs) {
        this._setMessage(`Well done! You finished in ${this._moves} moves.`);
        await addDoc(collection(db, 'gameResults'), {
          clicks: this._clicks,
          completedAt: serverTimestamp()
        });

      }
    } else {
      // Non-matching cards get flipped back after a short delay.
      this._isBusy = true;
      window.setTimeout(() => {
        this._flippedCards.forEach((card) => card.flip());
        this._flippedCards = [];
        this._isBusy = false;
      }, 800);
    }
  }

  async _showAverageClicks() {
  try {
    const snap = await getDocs(collection(db, 'gameResults'));

    let total = 0;
    let count = 0;

    snap.forEach((doc) => {
      const data = doc.data();
      if (typeof data.clicks === 'number') {
        total += data.clicks;
        count++;
      }
    });

    if (count === 0) {
      this._avgOut.textContent = 'No games recorded yet.';
      return;
    }

    const avg = total / count;
    this._avgOut.textContent = `Average clicks: ${avg.toFixed(2)} (from ${count} games)`;
  } catch (err) {
    this._avgOut.textContent = 'Could not load results from Firestore.';
    console.error(err);
  }
}


   // Resets the game board

  reset() {
    this._buildBoard();
  }

  _updateMoves() {
    this._movesEl.textContent = String(this._moves);
  }

  _setMessage(msg) {
    this._messageEl.textContent = msg ?? '';
  }


   //Parses a string into "3x4"

  static _parseSize(sizeStr) {
    const normalised = sizeStr.toLowerCase().replace(/\s+/g, '');
    const match = normalised.match(/^(\d+)x(\d+)$/);

    if (!match) {
      console.warn(
        `Invalid size "${sizeStr}", falling back to 2x2. Expected format "rowsxcolumns", e.g. "3x4".`
      );
      return { rows: 2, cols: 2 };
    }

    const rows = Number.parseInt(match[1], 10);
    const cols = Number.parseInt(match[2], 10);

    return { rows, cols };
  }

  /**
    Utility to find the ShapeCard instance from a click
    Uses composedPath because <shape-card> uses Shadow DOM
   */
  static _getShapeCardFromEvent(event) {
    if (typeof event.composedPath === 'function') {
      const path = event.composedPath();
      for (const node of path) {
        if (node instanceof ShapeCard) {
          return node;
        }
      }
    }
    return null;
  }
}

customElements.define('memory-game', MemoryGame);
