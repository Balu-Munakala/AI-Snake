import React from 'react';

export function StartScreen() {
  return (
    <section id="start-panel" className="start-panel is-hidden" aria-label="Snake start screen">

      <div className="start-content">

        <picture className="start-brand">
          <source media="(max-width: 520px)" srcSet={`${import.meta.env.BASE_URL}menu-badge.png`} />
          <img src={`${import.meta.env.BASE_URL}title-banner.png`} alt="" />
        </picture>

        <h2>
          Start a new run
        </h2>

        <p className="start-description">
          Choose a board, food mode, and strategy.
        </p>

        <div className="quick-stats" aria-label="Game statistics">

          <div className="quick-stat">
            <span>Games</span>
            <strong id="start-games">
              0
            </strong>
          </div>

          <div className="quick-stat">
            <span>Best Score</span>
            <strong id="start-best-score">
              0
            </strong>
          </div>

          <div className="quick-stat">
            <span>Win Rate</span>
            <strong id="start-win-rate">
              0%
            </strong>
          </div>

        </div>

        <div className="start-settings">
          <label htmlFor="start-board-size">Board size
            <select id="start-board-size" defaultValue="20">
              <option value="12">12 × 12</option>
              <option value="16">16 × 16</option>
              <option value="20">20 × 20</option>
              <option value="24">24 × 24</option>
            </select>
          </label>
          <label htmlFor="start-food-count">Food mode
            <select id="start-food-count">
              <option value="1">Single (1)</option>
              <option value="3">Medium (3)</option>
              <option value="8">More (8)</option>
            </select>
          </label>
          <label htmlFor="start-strategy">Strategy
            <select id="start-strategy"></select>
          </label>
          <label htmlFor="start-board-theme">Board style
            <select id="start-board-theme"></select>
          </label>
        </div>

        <div className="start-actions">

          <button id="start-ai-button" className="primary-button" type="button">
            Start game
          </button>

          <button id="view-stats-button" type="button">
            View Stats
          </button>

        </div>

      </div>

    </section>
  );
}
