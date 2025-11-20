import React from 'react';
import GameScene from './components/GameScene';

const App: React.FC = () => {
  return (
    <main className="w-screen h-screen overflow-hidden bg-gray-900">
      <GameScene />
    </main>
  );
};

export default App;
