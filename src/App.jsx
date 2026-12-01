import React, { useEffect, useRef, useState } from 'react';
import { toPng } from 'html-to-image';
import { Download, Eye, Plus, SlidersHorizontal, Sparkles, Trash2, Upload } from 'lucide-react';
import { ARENAS, DIVISIONS, THEMES } from './brand/tokens';
import { TEMPLATES } from './templates/registry';
import { parseScheduleText } from './utils/scheduleParser';

const PRESETS = {
  mono: `NEVA Arena Centre, 18.10.2026
10:00 "Старт" - "Авангард" (Р-лига u10)
11:00 "Хоккейный Город СКА" - "Норд Сити" (Р-лига u10)
12:00 "Нева" - "Адреналин" (Р-лига 3)
13:00 "Лисы" - "Оккервиль" (Р-лига 2)
14:00 "Невская Дружина" - "Ястребы" (Р-лига u14)
15:00 "Адреналин" - "Sharks Masters" (Р-лига 3)
16:00 "Хоккейный Город СКА-2" - "Ястребы" (Р-лига u14)
17:00 "Виктория-Оккервиль" - "Оккервиль" (Р-лига u10)
18:00 "Нева" - "Варягъ" (Р-лига u14)
19:00 "Норд Сити" - "Хоккейный Город СКА-2" (Р-лига u14)
20:00 "Хоккейный Город СКА" - "Норд Сити" (Р-лига 2)
21:00 "Позитив" - "Водоканал" (Р-лига 4)`,

  blue: `Фабрика Футбола, 18 октября 2026
10:00 "Норд Сити" - "Нева" (Р-лига 3)
11:15 "Оккервиль" - "Варягъ" (Р-лига 3)
12:30 "Адреналин" - "Sharks Masters" (Р-лига 3)
13:45 "Спарта" - "Хоккейный Город СКА-2" (Р-лига 3)
15:00 "Нева" - "Адреналин" (Р-лига 3)`,

  magenta: `NEVA Arena Centre, 18 октября 2026
10:00 "Спарта Dark" - "Нижегородец" (Р-лига Pw)
11:00 "Шуйские ласточки" - "Лада" (Р-лига Pw)
12:00 "Ника" - "Спарта" (Р-лига Pw)
14:00 "Нижегородец" - "Нева" (Р-лига Pw)
15:00 "Ника" - "Шуйские ласточки" (Р-лига Pw)
16:00 "Лада" - "Ю-Питер" (Р-лига Pw)`,
};

const initialParsed = parseScheduleText(PRESETS.mono);

export default function App() {
  const [activeTemplateId, setActiveTemplateId] = useState('schedule');
  const [rawInput, setRawInput] = useState(PRESETS.mono);
  const [data, setData] = useState({
    themeId: 'mono',
    arenaId: initialParsed.arenaId || 'neva',
    division: 'Р3',
    date: initialParsed.dateStr || '18 ОКТЯБРЯ 2026',
    monoLogos: true,
    matches: initialParsed.matches,
  });
  const [customLogos, setCustomLogos] = useState({});
  const [logoTeamName, setLogoTeamName] = useState('');
  const [exporting, setExporting] = useState(false);
  const [mobileTab, setMobileTab] = useState('edit'); // 'edit' | 'preview'
  const [previewScale, setPreviewScale] = useState(0.5);

  useEffect(() => {
    const updateScale = () => {
      const vw = window.innerWidth;
      if (vw <= 960) {
        const avail = Math.max(260, vw - 32);
        setPreviewScale(Math.min(0.55, avail / 1080));
      } else {
        const availW = vw - 520;
        const availH = window.innerHeight - 120;
        setPreviewScale(Math.min(0.5, availW / 1080, availH / 1350));
      }
    };
    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  const exportRef = useRef(null);
  const activeTemplate = TEMPLATES.find(t => t.id === activeTemplateId) || TEMPLATES[0];
  const PosterComponent = activeTemplate.Component;

  const applyParsedText = (text, forceTheme = null) => {
    setRawInput(text);
    const res = parseScheduleText(text);
    const nextTheme = forceTheme || res.suggestedTheme;
    setData(prev => ({
      ...prev,
      themeId: nextTheme,
      arenaId: res.arenaId || prev.arenaId,
      division: res.suggestedDivision || prev.division,
      date: res.dateStr || prev.date,
      monoLogos: THEMES[nextTheme]?.defaultMonoLogos ?? prev.monoLogos,
      matches: res.matches.length > 0 ? res.matches : prev.matches,
    }));
  };

  const handleThemeChange = (themeId) => {
    setData(prev => ({
      ...prev,
      themeId,
      monoLogos: THEMES[themeId].defaultMonoLogos,
    }));
  };

  const updateMatch = (idx, field, value) => {
    setData(prev => {
      const next = [...prev.matches];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, matches: next };
    });
  };

  const addMatch = () => {
    setData(prev => ({
      ...prev,
      matches: [
        ...prev.matches,
        { id: `m_${Date.now()}`, time: '18:00', division: prev.division || 'Р3', home: 'Нева', away: 'Спарта' },
      ],
    }));
  };

  const removeMatch = (idx) => {
    setData(prev => ({
      ...prev,
      matches: prev.matches.filter((_, i) => i !== idx),
    }));
  };

  const handleCustomLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file || !logoTeamName.trim()) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCustomLogos(prev => ({
        ...prev,
        [logoTeamName.trim().toLowerCase()]: reader.result,
      }));
      setLogoTeamName('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownload = async (scale = 1) => {
    if (!exportRef.current) return;
    setExporting(true);
    try {
      await document.fonts.ready;
      const dataUrl = await toPng(exportRef.current, {
        width: 1080,
        height: 1350,
        pixelRatio: scale,
        cacheBust: true,
      });
      const link = document.createElement('a');
      const slugDate = (data.date || 'schedule').toLowerCase().replace(/\s+/g, '-');
      link.download = `r-league-${data.themeId}-${slugDate}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Export failed:', err);
      alert('Не удалось сохранить PNG. Попробуйте ещё раз.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="studio">
      {/* Top Bar */}
      <header className="topbar">
        <div className="topbar-left">
          <div className="brand-title">R-LEAGUE STUDIO</div>
          <nav className="template-tabs">
            {TEMPLATES.map(t => (
              <button
                key={t.id}
                className={`tab-btn ${t.id === activeTemplateId ? 'active' : ''}`}
                disabled={t.status !== 'ready'}
                onClick={() => setActiveTemplateId(t.id)}
              >
                {t.name}
                {t.status !== 'ready' && <span className="soon-tag">скоро</span>}
              </button>
            ))}
          </nav>
        </div>

        <div className="topbar-actions">
          <button className="btn-secondary" onClick={() => handleDownload(2)} disabled={exporting}>
            <Download size={16} />
            HD (2160×2700)
          </button>
          <button className="btn-primary" onClick={() => handleDownload(1)} disabled={exporting}>
            <Download size={16} />
            {exporting ? 'Генерация...' : 'Скачать PNG (1080×1350)'}
          </button>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="mobile-tabs">
        <button
          className={`mobile-tab ${mobileTab === 'edit' ? 'active' : ''}`}
          onClick={() => setMobileTab('edit')}
        >
          <SlidersHorizontal size={16} />
          Редактор
        </button>
        <button
          className={`mobile-tab ${mobileTab === 'preview' ? 'active' : ''}`}
          onClick={() => setMobileTab('preview')}
        >
          <Eye size={16} />
          Предпросмотр
        </button>
      </div>

      {/* Main Split Workspace */}
      <main className={`workspace mobile-view-${mobileTab}`}>
        {/* Left Controls */}
        <aside className="sidebar">
          {/* Smart Paste */}
          <section className="panel">
            <div className="panel-head">
              <h2>Умный ввод расписания</h2>
              <div className="preset-row">
                <button className="chip" onClick={() => applyParsedText(PRESETS.mono, 'mono')}>Монохром</button>
                <button className="chip chip-blue" onClick={() => applyParsedText(PRESETS.mono, 'blue')}>Синий</button>
                <button className="chip chip-magenta" onClick={() => applyParsedText(PRESETS.magenta, 'magenta')}>Жен Pw</button>
              </div>
            </div>
            <textarea
              className="smart-textarea"
              rows={6}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              placeholder="Вставьте расписание в любом формате (из Excel, Telegram, заметок)..."
            />
            <button className="btn-parse" onClick={() => applyParsedText(rawInput)}>
              <Sparkles size={15} />
              Распознать и заполнить макет
            </button>
          </section>

          {/* Theme & Meta */}
          <section className="panel">
            <h2>Оформление и арена</h2>
            <div className="theme-grid">
              {Object.values(THEMES).map(t => (
                <button
                  key={t.id}
                  className={`theme-btn ${data.themeId === t.id ? 'active' : ''}`}
                  style={{ '--theme-color': t.accent }}
                  onClick={() => handleThemeChange(t.id)}
                >
                  <span className="theme-dot" style={{ background: t.accent }} />
                  {t.shortLabel}
                </button>
              ))}
            </div>

            <div className="form-grid">
              <label>
                <span>Арена</span>
                <select
                  value={data.arenaId}
                  onChange={e => setData(prev => ({ ...prev, arenaId: e.target.value }))}
                >
                  {ARENAS.map(a => (
                    <option key={a.id} value={a.id}>{a.shortName}</option>
                  ))}
                </select>
              </label>

              <label>
                <span>Дата</span>
                <input
                  type="text"
                  value={data.date}
                  onChange={e => setData(prev => ({ ...prev, date: e.target.value.toUpperCase() }))}
                />
              </label>

              <label className="checkbox-row">
                <input
                  type="checkbox"
                  checked={data.monoLogos}
                  onChange={e => setData(prev => ({ ...prev, monoLogos: e.target.checked }))}
                />
                <span>Монохромные логотипы команд</span>
              </label>
            </div>
          </section>

          {/* Editable Match List */}
          <section className="panel">
            <div className="panel-head">
              <h2>Матчи ({data.matches.length})</h2>
              <button className="chip" onClick={addMatch}>
                <Plus size={14} /> Добавить
              </button>
            </div>
            <div className="match-editor-list">
              {data.matches.map((m, idx) => (
                <div className="match-editor-row" key={m.id || idx}>
                  <input
                    className="inp-time"
                    value={m.time}
                    onChange={e => updateMatch(idx, 'time', e.target.value)}
                    placeholder="09:00"
                  />
                  {data.themeId !== 'magenta' && (
                    <input
                      className="inp-div"
                      value={m.division}
                      onChange={e => updateMatch(idx, 'division', e.target.value)}
                      placeholder="U10"
                    />
                  )}
                  <input
                    className="inp-team"
                    value={m.home}
                    onChange={e => updateMatch(idx, 'home', e.target.value)}
                    placeholder="Команда 1"
                  />
                  <input
                    className="inp-team"
                    value={m.away}
                    onChange={e => updateMatch(idx, 'away', e.target.value)}
                    placeholder="Команда 2"
                  />
                  <button className="btn-icon" onClick={() => removeMatch(idx)} title="Удалить">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Custom Team Logo Upload */}
          <section className="panel">
            <h2>Загрузить свой логотип команды (PNG)</h2>
            <div className="upload-row">
              <input
                type="text"
                placeholder="Название команды (напр. Балтика)"
                value={logoTeamName}
                onChange={e => setLogoTeamName(e.target.value)}
              />
              <label className={`btn-upload ${!logoTeamName.trim() ? 'disabled' : ''}`}>
                <Upload size={14} />
                PNG
                <input
                  type="file"
                  accept="image/png,image/webp,image/svg+xml"
                  disabled={!logoTeamName.trim()}
                  onChange={handleCustomLogoUpload}
                  hidden
                />
              </label>
            </div>
          </section>
        </aside>

        {/* Right Live Preview */}
        <section className="preview-stage">
          <div
            className="preview-scaler"
            style={{
              width: Math.round(1080 * previewScale),
              height: Math.round(1350 * previewScale),
            }}
          >
            <div
              className="preview-frame-shadow"
              style={{ transform: `scale(${previewScale})` }}
            >
              <PosterComponent data={data} customLogos={customLogos} />
            </div>
          </div>
        </section>
      </main>

      {/* Hidden full-resolution 1080x1350 export node */}
      <div className="export-offscreen" aria-hidden="true">
        <div ref={exportRef}>
          <PosterComponent data={data} customLogos={customLogos} />
        </div>
      </div>
    </div>
  );
}
