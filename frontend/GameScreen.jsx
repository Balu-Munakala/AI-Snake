import React from 'react';

const youtubeChannel = import.meta.env.VITE_YOUTUBE_CHANNEL_URL;

export function GameScreen() {
  return (
    <section id="game-screen" className="game-screen is-hidden" aria-label="Snake game">

      <div className="game-layout">
      <section className="game-area">

        <div id="board-frame" className="canvas-wrap" data-board-theme="arcade">

          <canvas id="game-canvas" role="img" aria-label="Snake game board" tabIndex={0}>
            Your browser does not support
            the Canvas element.
          </canvas>

          <div id="game-message" className="game-message" aria-live="assertive" aria-atomic="true">

            <p id="message-title">
              Ready?
            </p>

            <p id="message-detail">
              The snake will play automatically.
            </p>

            <dl id="victory-stats" className="victory-stats is-hidden">
              <div><dt>Food</dt><dd id="victory-score"></dd></div>
              <div><dt>Time</dt><dd id="victory-time"></dd></div>
              <div><dt>Board</dt><dd id="victory-board"></dd></div>
            </dl>

          </div>

        </div>

      </section>

      <div className="game-sidebar">

      <aside className="youtube-strip" aria-label="YouTube">
        <span className="youtube-play" aria-hidden="true" />
        <div>
          <strong>Snake Circuit on YouTube</strong>
          <p>Like the run? Leave a comment.</p>
        </div>
        {youtubeChannel
          ? <a href={youtubeChannel} target="_blank" rel="noopener noreferrer">Subscribe</a>
          : <span className="youtube-subscribe">Subscribe on YouTube</span>}
      </aside>

      <section id="live-stats" className="live-stats is-hidden" aria-label="Live game statistics">

        <div className="live-stat">
          <span>Game</span>
          <strong id="live-game-number">
            0
          </strong>
        </div>

        <div className="live-stat">
          <span>Score</span>
          <strong id="live-score">
            0
          </strong>
        </div>

        <div className="live-stat">
          <span>Length</span>
          <strong id="live-length">
            0
          </strong>
        </div>

        <div className="live-stat">
          <span>Time</span>
          <strong id="live-time">
            0s
          </strong>
        </div>

      </section>

      <section id="direction-pad" className="direction-pad" aria-label="Snake movement">
        <span data-direction="UP" aria-label="Up" role="img"></span>
        <span data-direction="LEFT" aria-label="Left" role="img"></span>
        <span data-direction="DOWN" aria-label="Down" role="img"></span>
        <span data-direction="RIGHT" aria-label="Right" role="img"></span>
      </section>

      <section id="ai-details" className="ai-decision-panel is-hidden" aria-label="Strategy details">

        <div className="ai-decision-header">
          <label className="panel-label" htmlFor="ai-strategy-select">Active strategy</label>
          <select id="ai-strategy-select"></select>
        </div>

        <div className="ai-decision-grid">

          <div className="ai-decision-item">
            <span>Head</span>
            <strong id="ai-head">--</strong>
          </div>

          <div className="ai-decision-item">
            <span>Food</span>
            <strong id="ai-food">--</strong>
          </div>

          <div className="ai-decision-item">
            <span>Current</span>
            <strong id="ai-current-direction">--</strong>
          </div>

          <div className="ai-decision-item">
            <span>Next</span>
            <strong id="ai-next-direction">--</strong>
          </div>

          <div className="ai-decision-item">
            <span id="ai-route-label">Path length</span>
            <strong id="ai-cycle-position">--</strong>
          </div>

        </div>

        <div className="ai-decision-actions">
          <button id="path-button" type="button">Show path</button>
          <label className="playback-control">
            <span>Speed</span>
            <select id="playback-speed" defaultValue="1">
              <option value="0.5">0.5×</option>
              <option value="1">1×</option>
              <option value="1.5">1.5×</option>
              <option value="2">2×</option>
              <option value="4">4×</option>
            </select>
          </label>
        </div>

      </section>

      <section className="controls-panel" aria-label="Game controls">

        <p id="status" className="status" role="status">
          READY
        </p>
        <p id="ai-strategy-status" className="strategy-status is-hidden" role="status"></p>

        <div className="actions">

          <button id="start-button" type="button">
            Start game
          </button>

          <button id="pause-button" type="button" disabled>
            Pause
          </button>

          <button id="back-button" type="button">
            Back
          </button>

          <button id="ai-details-button" className="ai-details-button" type="button"
                  aria-label="Show strategy details" aria-controls="ai-details" aria-expanded="false"
                  title="Show strategy details">⚙</button>

        </div>

        <p className="help">

          <kbd>↑</kbd>
          <kbd>↓</kbd>
          <kbd>←</kbd>
          <kbd>→</kbd>

          or

          <kbd>W</kbd>
          <kbd>A</kbd>
          <kbd>S</kbd>
          <kbd>D</kbd>

          to move ·

          <kbd>Space</kbd>
          pause ·

          <kbd>Enter</kbd>/<kbd>R</kbd>
          restart · <kbd>−</kbd>/<kbd>+</kbd> speed · <kbd>0</kbd> normal

        </p>

      </section>

      </div>
      </div>
    </section>
  );
}
