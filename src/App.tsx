/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useCallback } from 'react';
import { GameState, Language } from './types';
import GameCanvas from './components/GameCanvas';
import { Languages, Trophy, RotateCcw, ShieldAlert } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const translations = {
  en: {
    title: "MUSK Nova Defense",
    start: "Start Game",
    win: "Mission Accomplished!",
    lose: "Defense Failed",
    score: "Score",
    ammo: "Ammo",
    restart: "Play Again",
    instructions: "Click anywhere to launch interceptor missiles. Protect your cities and batteries!",
    rules: [
      "Protect 6 cities and 3 batteries from falling rockets.",
      "Click to launch interceptors. Aim ahead of the targets!",
      "Explosions destroy nearby rockets.",
      "Reach 1000 points to win. Game ends if all batteries are lost."
    ],
    targetReached: "Target Reached: 1000 Points",
    gameOverDesc: "All missile batteries have been destroyed."
  },
  zh: {
    title: "MUSK新星防御",
    start: "开始游戏",
    win: "任务完成！",
    lose: "防御失败",
    score: "得分",
    ammo: "弹药",
    restart: "再玩一次",
    nextLevel: "下一局",
    level: "关卡",
    instructions: "点击屏幕任何位置发射拦截导弹。保护你的城市和炮台！",
    rules: [
      "保护 6 座城市和 3 座炮台免受火箭袭击。",
      "点击发射拦截导弹。请预判敌方飞行路径！",
      "爆炸产生的范围伤害可摧毁附近火箭。",
      "达到 1000 分即获胜。若所有炮台被毁则失败。"
    ],
    targetReached: "达成目标：1000分",
    gameOverDesc: "所有导弹炮台已被摧毁。"
  }
};

export default function App() {
  const [lang, setLang] = useState<Language>('zh');
  const [gameState, setGameState] = useState<GameState>(GameState.START);
  const [score, setScore] = useState(0);
  const [level, setLevel] = useState(1);

  const t = translations[lang];

  const toggleLang = () => setLang(prev => prev === 'en' ? 'zh' : 'en');

  const handleGameEnd = useCallback((finalScore: number, won: boolean) => {
    setScore(finalScore);
    setGameState(won ? GameState.WON : GameState.LOST);
  }, []);

  const startGame = () => {
    setScore(0);
    setGameState(GameState.PLAYING);
  };

  const nextLevel = () => {
    setLevel(prev => prev + 1);
    setScore(0);
    setGameState(GameState.PLAYING);
  };

  const restartGame = () => {
    // Keep current level as requested: "从当前关卡重新开始，而不是回到关卡1"
    setScore(0);
    setGameState(GameState.PLAYING);
  };

  return (
    <div className="min-h-screen bg-neutral-950 text-white font-sans selection:bg-emerald-500/30 flex flex-col items-center justify-center p-4 overflow-hidden">
      {/* Header */}
      <div className="fixed top-0 left-0 right-0 p-4 flex justify-between items-center z-50">
        <h1 className="text-xl font-bold tracking-tighter flex items-center gap-2">
          <ShieldAlert className="text-emerald-500" />
          {t.title}
          <span className="ml-4 px-2 py-0.5 bg-emerald-500/20 text-emerald-500 text-xs rounded border border-emerald-500/30">
            {t.level} {level}
          </span>
        </h1>
        <button 
          onClick={toggleLang}
          className="p-2 rounded-full hover:bg-white/10 transition-colors flex items-center gap-2 text-sm font-medium"
        >
          <Languages size={18} />
          {lang === 'en' ? '中文' : 'English'}
        </button>
      </div>

      {/* Game Container */}
      <div className="relative w-full max-w-4xl aspect-[4/3] bg-black rounded-2xl border border-white/10 shadow-2xl overflow-hidden">
        <AnimatePresence mode="wait">
          {gameState === GameState.START && (
            <motion.div 
              key="start"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm p-8 text-center"
            >
              <motion.div
                initial={{ y: 20 }}
                animate={{ y: 0 }}
                className="space-y-6"
              >
                <h2 className="text-5xl font-black tracking-tighter uppercase italic text-emerald-500">
                  {t.title}
                </h2>
                <div className="max-w-md mx-auto space-y-4">
                  <p className="text-neutral-400 text-lg">
                    {t.instructions}
                  </p>
                  <div className="bg-white/5 border border-white/10 rounded-xl p-4 text-left space-y-2">
                    {t.rules.map((rule, i) => (
                      <div key={i} className="flex gap-3 text-sm text-neutral-300">
                        <span className="text-emerald-500 font-bold">•</span>
                        {rule}
                      </div>
                    ))}
                  </div>
                </div>
                <button 
                  onClick={startGame}
                  className="px-8 py-4 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full font-bold text-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/20"
                >
                  {t.start}
                </button>
              </motion.div>
            </motion.div>
          )}

          {(gameState === GameState.WON || gameState === GameState.LOST) && (
            <motion.div 
              key="end"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-black/90 backdrop-blur-md p-8 text-center"
            >
              <motion.div
                initial={{ scale: 0.9, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                className="space-y-6"
              >
                {gameState === GameState.WON ? (
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-20 h-20 bg-yellow-500/20 rounded-full flex items-center justify-center">
                      <Trophy className="text-yellow-500" size={40} />
                    </div>
                    <h2 className="text-4xl font-black text-yellow-500 uppercase">{t.win}</h2>
                    <p className="text-neutral-400">{t.targetReached}</p>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-4">
                    <div className="w-20 h-20 bg-red-500/20 rounded-full flex items-center justify-center">
                      <ShieldAlert className="text-red-500" size={40} />
                    </div>
                    <h2 className="text-4xl font-black text-red-500 uppercase">{t.lose}</h2>
                    <p className="text-neutral-400">{t.gameOverDesc}</p>
                  </div>
                )}
                
                <div className="text-2xl font-mono">
                  {t.score}: <span className="text-emerald-500">{score}</span>
                </div>

                <div className="flex gap-4">
                  {gameState === GameState.WON ? (
                    <button 
                      onClick={nextLevel}
                      className="flex items-center gap-2 px-8 py-4 bg-emerald-600 text-white hover:bg-emerald-500 rounded-full font-bold text-xl transition-all hover:scale-105 active:scale-95 shadow-lg shadow-emerald-500/20"
                    >
                      {t.nextLevel} {level + 1}
                    </button>
                  ) : (
                    <button 
                      onClick={restartGame}
                      className="flex items-center gap-2 px-8 py-4 bg-white text-black hover:bg-neutral-200 rounded-full font-bold text-xl transition-all hover:scale-105 active:scale-95"
                    >
                      <RotateCcw size={20} />
                      {t.restart}
                    </button>
                  )}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The Game Engine */}
        {gameState === GameState.PLAYING && (
          <GameCanvas onGameEnd={handleGameEnd} level={level} />
        )}
      </div>

      {/* Footer Info */}
      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-8 w-full max-w-4xl text-neutral-500 text-sm uppercase tracking-widest font-mono">
        <div className="flex flex-col gap-1 border-l border-neutral-800 pl-4">
          <span className="text-neutral-400">01 / Objective</span>
          <span>Reach 1000 points to win</span>
        </div>
        <div className="flex flex-col gap-1 border-l border-neutral-800 pl-4">
          <span className="text-neutral-400">02 / Controls</span>
          <span>Click to intercept rockets</span>
        </div>
        <div className="flex flex-col gap-1 border-l border-neutral-800 pl-4">
          <span className="text-neutral-400">03 / Status</span>
          <span>Cities lost are permanent</span>
        </div>
      </div>
    </div>
  );
}
