import React from 'react';

export function ScoreHeader() {
  return (
    <header className="topbar">

      <div className="header-brand">
        <img className="header-mark" src={`${import.meta.env.BASE_URL}logo-mark.png`} alt="" />
        <h1 id="game-title">
          Snake Circuit
        </h1>
      </div>

      <div className="scores" aria-label="Game scores">

        <div className="score-card">
          <span>Score</span>
          <strong id="score" aria-live="polite">
            0
          </strong>
        </div>

        <div className="score-card">
          <span>Best</span>
          <strong id="high-score">
            0
          </strong>
        </div>

      </div>

    </header>
  );
}
