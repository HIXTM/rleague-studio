import React from 'react';
import { ARENAS, COLORS, LOGO_PATHS, THEMES } from '../../brand/tokens';
import { resolveTeam } from '../../data/teams';

function RLeagueLogo({ color, width = 190 }) {
  const height = Math.round((width * 392) / 622);
  return (
    <svg width={width} height={height} viewBox={LOGO_PATHS.viewBox} fill="none" xmlns="http://www.w3.org/2000/svg">
      <path fillRule="evenodd" clipRule="evenodd" d={LOGO_PATHS.r} fill={color} />
      <path fillRule="evenodd" clipRule="evenodd" d={LOGO_PATHS.liga} fill={color} />
    </svg>
  );
}

function TeamAvatar({ team, accent, accentSoft, monoLogos, size = 60 }) {
  const src = team.isCustom ? team.logoUrl : monoLogos ? team.monoLogo : team.colorLogo;

  if (src) {
    return (
      <div
        style={{
          width: size,
          height: size,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <img
          src={src}
          alt={team.name}
          crossOrigin="anonymous"
          style={{
            width: size,
            height: size,
            objectFit: 'contain',
            filter: team.isCustom && monoLogos ? 'grayscale(100%) contrast(1.15)' : 'none',
          }}
        />
      </div>
    );
  }

  return (
    <div
      style={{
        width: size - 4,
        height: size - 4,
        borderRadius: 999,
        flexShrink: 0,
        backgroundColor: accentSoft,
        border: `1.5px solid ${accent}40`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontFamily: "'Unbounded', sans-serif",
        fontWeight: 700,
        fontSize: Math.round(size * 0.27),
        color: accent,
      }}
    >
      {team.initials}
    </div>
  );
}

export default function SchedulePoster({ data, customLogos = {} }) {
  const theme = THEMES[data.themeId] || THEMES.mono;
  const arena = ARENAS.find(a => a.id === data.arenaId) || ARENAS[0];
  const matches = data.matches || [];
  const count = matches.length;

  // Dynamic density so 4 matches look airy and 12 matches fit without overflow
  const isDense = count >= 10;
  const isMedium = count >= 7 && count < 10;
  const rowPadY = isDense ? 8 : isMedium ? 11 : 14;
  const rowGap = isDense ? 9 : isMedium ? 13 : 18;
  const teamFontSize = isDense ? 18 : 20;
  const timeFontSize = isDense ? 20 : 22;
  const logoSize = isDense ? 54 : isMedium ? 60 : 66;

  const badgeText = theme.id === 'magenta' ? 'ЖЕНСКИЙ ДИВИЗИОН · Pw' : null;

  const slashes = [
    { left: -115, top: 90, w: 360, h: 12, op: 0.9 },
    { left: -85, top: 135, w: 320, h: 6, op: 0.45 },
    { left: -105, top: 175, w: 260, h: 18, op: 0.16 },
    { right: -115, bottom: 90, w: 360, h: 12, op: 0.9 },
    { right: -85, bottom: 135, w: 320, h: 6, op: 0.45 },
    { right: -105, bottom: 175, w: 260, h: 18, op: 0.16 },
  ];

  return (
    <div
      style={{
        width: 1080,
        height: 1350,
        backgroundColor: COLORS.white,
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: isDense ? '44px 60px 40px' : '56px 64px 50px',
        boxSizing: 'border-box',
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Minimalist dynamic corner slashes */}
      {slashes.map((s, idx) => (
        <div
          key={idx}
          style={{
            position: 'absolute',
            left: s.left,
            right: s.right,
            top: s.top,
            bottom: s.bottom,
            width: s.w,
            height: s.h,
            borderRadius: s.h / 2,
            backgroundColor: theme.accent,
            opacity: s.op,
            transform: 'rotate(-42deg)',
            pointerEvents: 'none',
          }}
        />
      ))}

      {/* Header */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: isDense ? 10 : 14,
          zIndex: 1,
        }}
      >
        <RLeagueLogo color={theme.accent} width={isDense ? 165 : 190} />

        {badgeText && (
          <div
            style={{
              backgroundColor: theme.accentSoft,
              color: theme.accent,
              fontFamily: "'Unbounded', sans-serif",
              fontWeight: 700,
              fontSize: 15,
              letterSpacing: '0.04em',
              padding: '8px 22px',
              borderRadius: 999,
            }}
          >
            {badgeText}
          </div>
        )}

        <div
          style={{
            fontFamily: "'Unbounded', sans-serif",
            fontWeight: 700,
            fontSize: isDense ? 28 : 32,
            color: COLORS.charcoal,
            textAlign: 'center',
            lineHeight: 1.15,
          }}
        >
          {arena.name}
        </div>
        <div
          style={{
            fontSize: 18,
            fontWeight: 500,
            color: COLORS.muted,
            textAlign: 'center',
          }}
        >
          {arena.address}
        </div>
      </div>

      {/* Match rows */}
      <div
        style={{
          width: '100%',
          display: 'flex',
          flexDirection: 'column',
          gap: rowGap,
          zIndex: 1,
        }}
      >
        {matches.length === 0 ? (
          <div
            style={{
              padding: '64px 32px',
              borderRadius: 20,
              backgroundColor: COLORS.bgLight,
              border: `1.5px dashed ${COLORS.border}`,
              textAlign: 'center',
              color: COLORS.muted,
              fontSize: 20,
            }}
          >
            Добавьте матчи слева или вставьте текст расписания
          </div>
        ) : (
          matches.map((m, idx) => {
            const homeTeam = resolveTeam(m.home, customLogos);
            const awayTeam = resolveTeam(m.away, customLogos);
            return (
              <div
                key={m.id || idx}
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'minmax(0, 1fr) 140px minmax(0, 1fr)',
                  alignItems: 'center',
                  columnGap: 16,
                  padding: `${rowPadY}px 20px`,
                  borderRadius: 16,
                  backgroundColor: COLORS.bgLight,
                  border: `1.5px solid ${theme.accent}59`,
                }}
              >
                {/* Home */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                  <TeamAvatar
                    team={homeTeam}
                    accent={theme.accent}
                    accentSoft={theme.accentSoft}
                    monoLogos={data.monoLogos}
                    size={logoSize}
                  />
                  <div
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      fontSize: teamFontSize,
                      fontWeight: 600,
                      color: COLORS.charcoal,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {homeTeam.name}
                  </div>
                </div>

                {/* Time & Division */}
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    textAlign: 'center',
                    gap: 3,
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      textAlign: 'center',
                      fontFamily: "'Unbounded', sans-serif",
                      fontWeight: 700,
                      fontSize: timeFontSize,
                      color: theme.accent,
                      lineHeight: 1.1,
                    }}
                  >
                    {m.time || '—'}
                  </div>
                  {theme.showDivTag && m.division && (
                    <div
                      style={{
                        width: '100%',
                        textAlign: 'center',
                        fontSize: 13,
                        fontWeight: 700,
                        color: COLORS.muted,
                        lineHeight: 1.15,
                      }}
                    >
                      {m.division}
                    </div>
                  )}
                </div>

                {/* Away */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                  <div
                    style={{
                      flex: 1,
                      textAlign: 'center',
                      fontSize: teamFontSize,
                      fontWeight: 600,
                      color: COLORS.charcoal,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                  >
                    {awayTeam.name}
                  </div>
                  <TeamAvatar
                    team={awayTeam}
                    accent={theme.accent}
                    accentSoft={theme.accentSoft}
                    monoLogos={data.monoLogos}
                    size={logoSize}
                  />
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 6,
          zIndex: 1,
        }}
      >
        {data.date && (
          <div
            style={{
              fontFamily: "'Unbounded', sans-serif",
              fontWeight: 700,
              fontSize: 28,
              color: theme.accent,
              textAlign: 'center',
            }}
          >
            {data.date}
          </div>
        )}
        <div
          style={{
            fontSize: 16,
            fontWeight: 600,
            color: COLORS.muted,
          }}
        >
          rliga.join.hockey
        </div>
      </div>
    </div>
  );
}
