import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import {
  TYPEWRITER_COOLDOWN_MS,
  TYPEWRITER_DURATION_SEC,
  TYPEWRITER_WORDS,
} from '../game/activities';
import { gameAudio } from '../services/audio';

interface TypewriterSprintModalProps {
  lastPlayedAt: number;
  bestScore: number;
  onClose: () => void;
  onCompleteSprint: (score: number) => { coinsEarned: number; bonusSpeedPotion: boolean };
}

function pickRandomWord(exclude?: string): string {
  const pool = exclude ? TYPEWRITER_WORDS.filter((w) => w !== exclude) : TYPEWRITER_WORDS;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const TypewriterSprintModal: React.FC<TypewriterSprintModalProps> = ({
  lastPlayedAt,
  bestScore,
  onClose,
  onCompleteSprint,
}) => {
  const [phase, setPhase] = useState<'idle' | 'running' | 'finished'>('idle');
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [timeLeft, setTimeLeft] = useState(TYPEWRITER_DURATION_SEC);
  const [score, setScore] = useState(0);
  const [word, setWord] = useState(() => pickRandomWord());
  const [typed, setTyped] = useState('');
  const [result, setResult] = useState<{ coinsEarned: number; bonusSpeedPotion: boolean } | null>(
    null
  );
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scoreRef = useRef(0);
  scoreRef.current = score;

  useEffect(() => {
    if (phase === 'running') return;
    const id = window.setInterval(() => setNowMs(Date.now()), 250);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== 'running') return;
    inputRef.current?.focus();
    const id = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          const outcome = onCompleteSprint(scoreRef.current);
          setResult(outcome);
          setPhase('finished');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [phase, onCompleteSprint]);

  const cooldownRem = Math.max(0, lastPlayedAt + TYPEWRITER_COOLDOWN_MS - nowMs);
  const cooldownSec = Math.ceil(cooldownRem / 1000);

  const handleStart = () => {
    if (cooldownRem > 0) return;
    setScore(0);
    scoreRef.current = 0;
    setTimeLeft(TYPEWRITER_DURATION_SEC);
    setWord(pickRandomWord());
    setTyped('');
    setResult(null);
    setPhase('running');
  };

  const handleChange = (val: string) => {
    setTyped(val);
    if (val.trim().toLowerCase() === word) {
      gameAudio.playCoinPickup();
      setScore((s) => s + 1);
      setWord((prev) => pickRandomWord(prev));
      setTyped('');
    }
  };

  return (
    <div
      role="dialog"
      aria-label="Typewriter Sprint"
      className="fixed inset-0 z-40 bg-black/45 flex items-center justify-center p-4"
    >
      <div className="bg-[#FBF9F4] border border-[#111111]/20 rounded-xl shadow-2xl w-full max-w-md overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#111111]/12 bg-white">
          <div className="flex items-center gap-3">
            <h2 className="text-lg font-bold text-[#111111]">Typewriter</h2>
            <span className="text-xs font-mono-num text-[#52525B]">Best: {bestScore}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Typewriter"
            className="w-9 h-9 rounded-md border border-[#111111]/15 flex items-center justify-center hover:bg-[#EFECE4] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {phase === 'idle' && (
            <div className="bg-white border border-[#111111]/14 rounded-lg p-6 text-center space-y-4">
              <div className="text-sm font-mono-num text-[#52525B]">
                {TYPEWRITER_DURATION_SEC}s · +6 Coins / Word · 10+ Words = Speed Potion
              </div>
              <button
                type="button"
                disabled={cooldownRem > 0}
                onClick={handleStart}
                className="px-6 py-2.5 rounded-md bg-[#111111] text-white text-sm font-bold hover:bg-[#27272A] disabled:opacity-40 cursor-pointer"
              >
                {cooldownRem > 0 ? `Cooldown ${cooldownSec}s` : 'Start'}
              </button>
            </div>
          )}

          {phase === 'running' && (
            <div className="bg-white border border-[#111111]/14 rounded-lg p-5 space-y-4 text-center">
              <div className="flex items-center justify-between text-xs font-mono-num font-bold">
                <span className="text-[#111111]">Score: {score}</span>
                <span className={timeLeft <= 5 ? 'text-rose-700' : 'text-[#52525B]'}>
                  {timeLeft}s
                </span>
              </div>
              <div className="text-3xl font-bold tracking-wide text-[#111111] py-2 select-none">
                {word}
              </div>
              <input
                ref={inputRef}
                type="text"
                value={typed}
                onChange={(e) => handleChange(e.target.value)}
                aria-label="Type word"
                autoComplete="off"
                autoCapitalize="off"
                spellCheck={false}
                className="w-full px-3.5 py-2.5 text-center text-base font-mono-num bg-[#FBF9F4] border border-[#111111]/25 rounded-md focus:outline-none focus:border-[#111111]"
              />
            </div>
          )}

          {phase === 'finished' && result && (
            <div className="bg-white border border-[#111111]/14 rounded-lg p-6 text-center space-y-4">
              <div className="text-2xl font-mono-num font-bold text-[#111111]">
                Score: {score}
              </div>
              <div className="flex items-center justify-center gap-2 text-xs font-mono-num font-bold">
                <span className="px-2.5 py-1 rounded bg-amber-100 text-amber-800">
                  +{result.coinsEarned} Coins
                </span>
                {result.bonusSpeedPotion && (
                  <span className="px-2.5 py-1 rounded bg-sky-100 text-sky-800">
                    +1 Speed Potion
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2 rounded-md bg-[#111111] text-white text-xs font-semibold hover:bg-[#27272A] cursor-pointer"
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
