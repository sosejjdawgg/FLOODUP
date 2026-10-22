import { useId } from "react";

export type Mood = "idle" | "think" | "happy" | "wow" | "sleep";

/**
 * Pip, the guide, with five evolution stages:
 * 0 Egg · 1 Pip · 2 Glow Pip (aura + star antenna) · 3 Sage Pip (hat + orbiting shapes)
 * · 4 Astral Pip (a big veiny brain under a glass dome, halo and wings).
 */
export function Mascot({
  mood = "idle", size = 72, say, stage = 1, hue,
}: { mood?: Mood; size?: number; say?: string; stage?: number; hue?: number }) {
  const uid = useId().replace(/:/g, "");
  const body = hue === undefined ? "var(--accent)" : `hsl(${hue} 85% 66%)`;
  const deep = hue === undefined ? "var(--accent-3)" : `hsl(${(hue + 60) % 360} 70% 52%)`;
  const tip = hue === undefined ? "var(--accent-2)" : `hsl(${(hue + 150) % 360} 90% 70%)`;

  if (stage <= 0) return <Egg size={size} say={say} mood={mood} uid={uid} body={body} tip={tip} />;

  const astral = stage >= 4;
  return (
    <div className={`mascot mood-${mood} stage-${stage}`} style={{ width: size, height: size }}>
      {say && <div className="speech">{say}</div>}
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <radialGradient id={`b${uid}`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="white" stopOpacity="0.95" />
            <stop offset="0.25" stopColor={body} />
            <stop offset="1" stopColor={deep} />
          </radialGradient>
          <linearGradient id={`rb${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#8fd3ff" />
            <stop offset="0.35" stopColor={body} />
            <stop offset="0.7" stopColor="#ff9ad5" />
            <stop offset="1" stopColor="#ffd166" />
          </linearGradient>
          <radialGradient id={`aura${uid}`}>
            <stop offset="0.45" stopColor={body} stopOpacity="0.45" />
            <stop offset="1" stopColor={body} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`brain${uid}`} cx="40%" cy="35%" r="70%">
            <stop offset="0" stopColor="#ffd6e7" />
            <stop offset="0.6" stopColor="#ff9cc4" />
            <stop offset="1" stopColor="#e06a9f" />
          </radialGradient>
          <linearGradient id={`glass${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="white" stopOpacity="0.5" />
            <stop offset="1" stopColor="white" stopOpacity="0.05" />
          </linearGradient>
        </defs>

        {stage >= 2 && <circle cx="50" cy="52" r={astral ? 58 : 50} fill={`url(#aura${uid})`} className="pip-aura" />}
        {astral && (
          <g className="pip-wings">
            <path d="M14 54 C-8 40 -10 18 4 14 C8 26 14 34 22 40 Z" fill="white" opacity="0.85" />
            <path d="M86 54 C108 40 110 18 96 14 C92 26 86 34 78 40 Z" fill="white" opacity="0.85" />
            <path d="M12 50 C0 42 -2 30 4 24" stroke="#cfd6ff" strokeWidth="2" fill="none" />
            <path d="M88 50 C100 42 102 30 96 24" stroke="#cfd6ff" strokeWidth="2" fill="none" />
          </g>
        )}
        <ellipse cx="50" cy="94" rx="26" ry="4" className="pip-shadow" />

        <g className="pip-body">
          <path d="M50 10 C78 10 92 32 92 56 C92 78 74 90 50 90 C26 90 8 78 8 56 C8 32 22 10 50 10 Z" fill={astral ? `url(#rb${uid})` : `url(#b${uid})`} />
          {astral && <path d="M50 10 C78 10 92 32 92 56 C92 78 74 90 50 90 C26 90 8 78 8 56 C8 32 22 10 50 10 Z" fill={`url(#b${uid})`} opacity="0.45" />}

          {/* Antenna (stages 1–3) */}
          {stage < 4 && (
            <>
              <path d="M50 10 C54 2 62 0 66 4" stroke={deep} strokeWidth="4" fill="none" strokeLinecap="round" />
              {stage >= 2 ? (
                <path className="pip-star" d="M67 -4 L69.5 1.5 L75.5 2 L71 6 L72.5 12 L67 9 L61.5 12 L63 6 L58.5 2 L64.5 1.5 Z" fill="#ffd166" />
              ) : (
                <circle cx="67" cy="4" r="4" fill={tip} />
              )}
            </>
          )}

          {/* Sage hat */}
          {stage === 3 && (
            <g className="pip-hat">
              <path d="M22 22 L50 -18 L70 20 Z" fill="#5b3fd1" />
              <path d="M18 22 Q46 30 76 20 Q48 14 18 22 Z" fill="#7b5cff" />
              <path d="M44 -2 L46 2 L50 2.4 L47 5 L48 9 L44 7 L40 9 L41 5 L38 2.4 L42 2 Z" fill="#ffd166" />
            </g>
          )}

          {/* Astral brain dome */}
          {astral && (
            <g className="pip-brain">
              <ellipse cx="50" cy="20" rx="34" ry="27" fill={`url(#glass${uid})`} stroke="white" strokeOpacity="0.55" strokeWidth="1.6" />
              <path d="M22 26 C18 10 30 -2 42 2 C46 -4 56 -4 60 2 C72 -2 84 10 78 26 C80 32 72 38 64 34 C58 40 44 40 38 34 C28 38 20 32 22 26 Z" fill={`url(#brain${uid})`} />
              {/* Fold lines (gyri) */}
              <g stroke="#c4467f" strokeWidth="1.8" fill="none" strokeLinecap="round" opacity="0.85">
                <path d="M50 2 C48 10 52 18 49 36" />
                <path d="M30 12 C36 10 38 16 34 20 C30 24 36 28 40 26" />
                <path d="M26 24 C30 22 32 28 28 30" />
                <path d="M42 8 C38 12 44 16 42 20" />
                <path d="M70 12 C64 10 62 16 66 20 C70 24 64 28 60 26" />
                <path d="M74 24 C70 22 68 28 72 30" />
                <path d="M58 8 C62 12 56 16 58 20" />
              </g>
              {/* Veins */}
              <g stroke="#9b6bff" strokeWidth="1.1" fill="none" strokeLinecap="round" className="pip-veins">
                <path d="M34 4 C36 8 32 10 35 14 M35 14 C38 15 39 12 41 14" />
                <path d="M66 4 C64 8 68 10 65 14 M65 14 C62 15 61 12 59 14" />
                <path d="M30 30 C33 28 36 31 38 29" />
                <path d="M70 30 C67 28 64 31 62 29" />
                <path d="M46 26 C48 30 52 30 54 26" />
              </g>
              <ellipse cx="36" cy="6" rx="8" ry="3.5" fill="white" opacity="0.55" transform="rotate(-20 36 6)" />
              <ellipse cx="50" cy="-12" rx="16" ry="3" fill="none" stroke="#ffd166" strokeWidth="2.6" className="pip-halo" />
            </g>
          )}

          <g className="pip-eyes">
            {mood === "happy" ? (
              <>
                <path d="M30 54 Q36 46 42 54" stroke="#1a1640" strokeWidth="4.5" fill="none" strokeLinecap="round" />
                <path d="M58 54 Q64 46 70 54" stroke="#1a1640" strokeWidth="4.5" fill="none" strokeLinecap="round" />
              </>
            ) : mood === "sleep" ? (
              <>
                <path d="M30 54 H42" stroke="#1a1640" strokeWidth="4" strokeLinecap="round" />
                <path d="M58 54 H70" stroke="#1a1640" strokeWidth="4" strokeLinecap="round" />
              </>
            ) : (
              <>
                <ellipse cx="36" cy="52" rx="6" ry={mood === "wow" ? 9 : 8} fill="#1a1640" />
                <ellipse cx="64" cy="52" rx="6" ry={mood === "wow" ? 9 : 8} fill="#1a1640" />
                <circle cx="38" cy="48" r="2.2" fill="white" />
                <circle cx="66" cy="48" r="2.2" fill="white" />
                {stage >= 3 && (
                  <>
                    <circle cx="35" cy="55" r="1" fill="white" opacity="0.8" />
                    <circle cx="63" cy="55" r="1" fill="white" opacity="0.8" />
                  </>
                )}
              </>
            )}
          </g>
          {astral && (
            <g stroke="#1a1640" strokeWidth="1.6" fill="none" opacity="0.8">
              <circle cx="36" cy="52" r="10" />
              <circle cx="64" cy="52" r="10" />
              <path d="M46 52 H54" />
            </g>
          )}
          <ellipse cx="26" cy="66" rx="6" ry="3.5" fill="#ff7aa8" opacity="0.55" />
          <ellipse cx="74" cy="66" rx="6" ry="3.5" fill="#ff7aa8" opacity="0.55" />
          {mood === "wow" ? (
            <ellipse cx="50" cy="72" rx="5" ry="6" fill="#1a1640" />
          ) : mood === "think" ? (
            <path d="M44 72 H56" stroke="#1a1640" strokeWidth="3.5" strokeLinecap="round" />
          ) : (
            <path d="M42 68 Q50 76 58 68" stroke="#1a1640" strokeWidth="3.5" fill="none" strokeLinecap="round" />
          )}
        </g>

        {stage >= 3 && (
          <g className="pip-orbit">
            <circle cx="50" cy="-2" r="4" fill={tip} />
            <path d="M96 54 L102 64 H90 Z" fill="#ffd166" />
            <rect x="0" y="60" width="8" height="8" rx="2" fill="#8fd3ff" />
          </g>
        )}
        {stage >= 2 && (
          <g className="pip-sparkles" fill="white">
            <path d="M12 18 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2 Z" />
            <path d="M88 76 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" />
            {astral && <path d="M92 30 l1.5 4 4 1.5 -4 1.5 -1.5 4 -1.5 -4 -4 -1.5 4 -1.5 Z" />}
          </g>
        )}
      </svg>
    </div>
  );
}

function Egg({ size, say, mood, uid, body, tip }: { size: number; say?: string; mood: Mood; uid: string; body: string; tip: string }) {
  return (
    <div className={`mascot egg mood-${mood}`} style={{ width: size, height: size }}>
      {say && <div className="speech">{say}</div>}
      <svg viewBox="0 0 100 100" width={size} height={size}>
        <defs>
          <radialGradient id={`egg${uid}`} cx="38%" cy="30%" r="80%">
            <stop offset="0" stopColor="#fffdf6" />
            <stop offset="0.7" stopColor="#f3ead8" />
            <stop offset="1" stopColor="#d9cbb0" />
          </radialGradient>
        </defs>
        <ellipse cx="50" cy="95" rx="22" ry="3.5" className="pip-shadow" />
        <g className="egg-body">
          <path d="M50 6 C74 6 86 44 86 62 C86 82 70 94 50 94 C30 94 14 82 14 62 C14 44 26 6 50 6 Z" fill={`url(#egg${uid})`} />
          <circle cx="34" cy="34" r="6" fill={body} opacity="0.75" />
          <circle cx="66" cy="28" r="4" fill={tip} opacity="0.75" />
          <circle cx="70" cy="70" r="7" fill={body} opacity="0.6" />
          <circle cx="28" cy="74" r="4" fill={tip} opacity="0.6" />
          <path d="M18 54 L28 48 L36 56 L46 47 L55 56 L64 47 L73 55 L83 50" stroke="#a89878" strokeWidth="2.6" fill="none" strokeLinejoin="round" />
          <g className="pip-eyes">
            <ellipse cx="40" cy="62" rx="4" ry="5.5" fill="#1a1640" />
            <ellipse cx="60" cy="62" rx="4" ry="5.5" fill="#1a1640" />
            <circle cx="41.5" cy="59.5" r="1.5" fill="white" />
            <circle cx="61.5" cy="59.5" r="1.5" fill="white" />
          </g>
        </g>
      </svg>
    </div>
  );
}
