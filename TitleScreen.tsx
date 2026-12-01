import React, { useEffect } from 'react';
import type { User } from 'firebase/auth';

interface TitleScreenProps {
  user: User | null;
  username: string;
  authLoading: boolean;
  onStart: () => void;
  onSignInGoogle: () => void;
  authError?: string | null;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  user,
  username,
  authLoading,
  onStart,
  onSignInGoogle,
  authError,
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <div
      data-testid="title-screen"
      className="fixed inset-0 z-40 flex flex-col justify-center p-6 md:p-12 pointer-events-none"
      style={{
        background:
          'linear-gradient(110deg, rgba(246, 244, 238, 0.96) 0%, rgba(246, 244, 238, 0.88) 46%, rgba(246, 244, 238, 0.25) 100%)',
      }}
    >
      {/* Main typographic emblem & CTA */}
      <div className="max-w-xl pointer-events-auto">
        <svg
          viewBox="0 0 520 132"
          className="w-full max-w-[460px] h-auto mb-6"
          aria-label="Font RNG."
        >
          <rect x="2" y="2" width="516" height="128" fill="#FFFFFF" stroke="#111111" strokeWidth="3" />
          <rect x="10" y="10" width="500" height="112" fill="none" stroke="#111111" strokeWidth="1" strokeDasharray="4 4" opacity="0.35" />
          <circle cx="44" cy="66" r="14" fill="#0A0A0A" />
          <text
            x="76"
            y="88"
            fill="#111111"
            fontFamily="Bricolage Grotesque, sans-serif"
            fontWeight="800"
            fontSize="66"
            letterSpacing="-2"
          >
            Font RNG.
          </text>
        </svg>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-7 py-3.5 text-base font-bold bg-[#111111] text-white rounded-md hover:bg-[#27272A] transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-md"
          >
            {user ? `Play (${username})` : 'Play Now'}
          </button>

          {!user && (
            <button
              type="button"
              onClick={onSignInGoogle}
              disabled={authLoading}
              className="px-5 py-3.5 text-sm font-semibold bg-white text-[#111111] border border-[#111111]/25 rounded-md hover:bg-[#EFECE4] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              {authLoading ? 'Signing in...' : 'Sign in with Google'}
            </button>
          )}
        </div>

        {authError && (
          <p className="mt-3 text-xs text-rose-700 font-medium">{authError}</p>
        )}
      </div>
    </div>
  );
};
