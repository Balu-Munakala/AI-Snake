import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { ScoreHeader } from './ScoreHeader';
import { StartScreen } from './StartScreen';
import { GameScreen } from './GameScreen';
import { StatisticsScreen } from './StatisticsScreen';
import gameScripts from './game-scripts.json';
import '../style.css';

let gameStartup;

function startGameController() {
  gameStartup ??= gameScripts.reduce((previous, path) => previous.then(() =>
    new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = new URL(path, document.baseURI).href;
      script.onload = resolve;
      script.onerror = () => reject(new Error(`Could not load ${path}`));
      document.head.append(script);
    })
  ), Promise.resolve());
  return gameStartup;
}

function SnakeCircuit() {
  const [startupMessage, setStartupMessage] = useState('Loading game…');

  useEffect(() => {
    startGameController().then(() => {
      const game = window.snakeGame;
      if (!game) throw new Error('The game controller did not start');
      setStartupMessage('');
    }).catch(error => setStartupMessage(`${error.message}. Reload to try again.`));
  }, []);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;

    function pauseInBackground() {
      const game = window.snakeGame;
      if (document.hidden && game?.getState() === 'RUNNING') game.pause();
    }

    document.addEventListener('visibilitychange', pauseInBackground);
    return () => document.removeEventListener('visibilitychange', pauseInBackground);
  }, []);

  return (
    <main className="app-shell" aria-labelledby="game-title">
      <ScoreHeader />
      {startupMessage && <p role="status">{startupMessage}</p>}
      <StartScreen />
      <GameScreen />
      <StatisticsScreen />
    </main>
  );
}

createRoot(document.getElementById('root')).render(<SnakeCircuit />);
