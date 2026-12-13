import React from 'react';

export function StatisticsScreen() {
  return (
    <section id="stats-screen" className="stats-screen is-hidden" aria-label="Snake statistics">

      <div className="stats-header">

        <div>

          <p className="panel-label">
            PERFORMANCE
          </p>

          <h2>
            Statistics
          </h2>

        </div>

        <button id="stats-back-button" type="button">
          Back
        </button>

      </div>

      <div className="stats-grid">

        <div className="stat-card">
          <span>Games Played</span>
          <strong id="stats-games-played">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Games Won</span>
          <strong id="stats-games-won">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Games Lost</span>
          <strong id="stats-games-lost">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Win Rate</span>
          <strong id="stats-win-rate">
            0%
          </strong>
        </div>

        <div className="stat-card">
          <span>Current Score</span>
          <strong id="stats-current-score">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Best Score</span>
          <strong id="stats-best-score">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Current Length</span>
          <strong id="stats-current-length">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Best Length</span>
          <strong id="stats-best-length">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Food Eaten</span>
          <strong id="stats-food-eaten">
            0
          </strong>
        </div>

        <div className="stat-card">
          <span>Current Time</span>
          <strong id="stats-current-time">
            0s
          </strong>
        </div>

        <div className="stat-card">
          <span>Total Play Time</span>
          <strong id="stats-total-time">
            0s
          </strong>
        </div>

        <div className="stat-card">
          <span>Best Game Time</span>
          <strong id="stats-best-time">
            0s
          </strong>
        </div>

      </div>

    </section>
  );
}
