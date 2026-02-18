import { useEffect, useMemo, useRef, useState } from "react";
import { GameCard } from "./components/GameCard";
import { SearchBar } from "./components/SearchBar";
import { GAMES, type GameMeta } from "./data/games";
import type { ConvertDirection } from "./plugins/types";
import { convertArchive } from "./workers/converterClient";

type Language = "en" | "zh";

interface CopyPack {
  searchPlaceholder: string;
  projectIntro: string;
  switchToPc: string;
  pcToSwitch: string;
  dropTitle: string;
  dropHint: string;
  convert: string;
  converting: string;
  download: string;
  back: string;
  langButton: string;
  empty: string;
  topTitle: string;
  noFileError: string;
  structureTitle: string;
  pcDirLabel: string;
  inputZipLabel: string;
  outputZipLabel: string;
}

const COPY: Record<Language, CopyPack> = {
  en: {
    searchPlaceholder: "Game name / Steam App ID",
    projectIntro: "A pure frontend save conversion tool for Nintendo Switch and PC games.",
    switchToPc: "Switch → PC",
    pcToSwitch: "PC → Switch",
    dropTitle: "Drop ZIP here",
    dropHint: "or click to choose",
    convert: "Convert",
    converting: "Converting...",
    download: "Download ZIP",
    back: "Back",
    langButton: "中文",
    empty: "No match",
    topTitle: "NS <-> PC Save Transfer",
    noFileError: "Please choose a ZIP file first.",
    structureTitle: "PC -> Switch ZIP Structure",
    pcDirLabel: "PC directory (example)",
    inputZipLabel: "Before convert (upload PC zip)",
    outputZipLabel: "After convert (download Switch zip)",
  },
  zh: {
    searchPlaceholder: "游戏名 / Steam App ID",
    projectIntro: "纯前端的Nintendo Switch和PC的游戏存档转换工具",
    switchToPc: "Switch 转 PC",
    pcToSwitch: "PC 转 Switch",
    dropTitle: "拖拽 ZIP 到这里",
    dropHint: "或点击选择文件",
    convert: "开始转换",
    converting: "转换中...",
    download: "下载 ZIP",
    back: "返回",
    langButton: "EN",
    empty: "没有匹配结果",
    topTitle: "NS <-> PC 存档转换",
    noFileError: "请先选择 ZIP 文件。",
    structureTitle: "PC -> Switch 压缩包结构",
    pcDirLabel: "PC 存档目录示例",
    inputZipLabel: "转换前（上传 PC zip）",
    outputZipLabel: "转换后（下载 Switch zip）",
  },
};

interface ConvertResult {
  url: string;
  outputName: string;
}

function runViewTransition(action: () => void) {
  action();
}

const LANGUAGE_STORAGE_KEY = "ns-save.language";

function detectInitialLanguage(): Language {
  if (typeof window === "undefined") {
    return "en";
  }

  const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
  if (saved === "en" || saved === "zh") {
    return saved;
  }

  const languages = window.navigator.languages?.length
    ? window.navigator.languages
    : [window.navigator.language];
  const prefersChinese = languages.some((lang) => lang.toLowerCase().startsWith("zh"));
  return prefersChinese ? "zh" : "en";
}

function App() {
  const [query, setQuery] = useState("");
  const [language, setLanguage] = useState<Language>(() => detectInitialLanguage());
  const [selectedGame, setSelectedGame] = useState<GameMeta | null>(null);
  const [direction, setDirection] = useState<ConvertDirection>("switch_to_pc");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setDragging] = useState(false);
  const [isConverting, setConverting] = useState(false);
  const [result, setResult] = useState<ConvertResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const text = COPY[language];

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.title = text.topTitle;
    }
  }, [text.topTitle]);

  const filtered = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return GAMES;
    }

    return GAMES.filter((game) => {
      const idText = String(game.appId);
      const zhAliasText = (game.aliasesZh ?? []).join(" ").toLowerCase();
      return (
        game.name.toLowerCase().includes(normalized) ||
        game.nameZh.toLowerCase().includes(normalized) ||
        zhAliasText.includes(normalized) ||
        idText.includes(normalized)
      );
    });
  }, [query]);

  useEffect(() => {
    return () => {
      if (result?.url) {
        URL.revokeObjectURL(result.url);
      }
    };
  }, [result]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    }
  }, [language]);

  const setNextFile = (next: File | null) => {
    setFile(next);
    setError(null);
    if (result?.url) {
      URL.revokeObjectURL(result.url);
    }
    setResult(null);
  };

  const openGame = (game: GameMeta) => {
    runViewTransition(() => {
      setSelectedGame(game);
      setDirection("switch_to_pc");
      setNextFile(null);
    });
  };

  const closeGame = () => {
    runViewTransition(() => {
      setSelectedGame(null);
      setDirection("switch_to_pc");
      setNextFile(null);
    });
  };

  const onConvert = async () => {
    if (!selectedGame) {
      return;
    }
    if (!file) {
      setError(text.noFileError);
      return;
    }

    setError(null);
    setConverting(true);
    try {
      const output = await convertArchive({
        pluginId: selectedGame.id,
        direction,
        file,
      });
      const url = URL.createObjectURL(output.blob);
      setResult({ url, outputName: output.outputName });
    } catch (conversionError) {
      const message = conversionError instanceof Error ? conversionError.message : String(conversionError);
      setError(message);
    } finally {
      setConverting(false);
    }
  };

  return (
    <main className="page home-page">
      <section className="hero">
        <button
          type="button"
          className="lang-toggle"
          data-testid="lang-toggle"
          onClick={() => setLanguage((prev) => (prev === "en" ? "zh" : "en"))}
        >
          {text.langButton}
        </button>
        <h1>{text.topTitle}</h1>
        <p className="hero-subtitle">{text.projectIntro}</p>
        <SearchBar value={query} placeholder={text.searchPlaceholder} onChange={setQuery} />
      </section>

      <section className="cards-wrap" aria-live="polite">
        <div className="cards-grid" data-testid="cards-grid">
          {filtered.map((game) => (
            <GameCard
              game={game}
              key={game.id}
              displayName={language === "zh" ? game.nameZh : game.name}
              onSelect={openGame}
            />
          ))}
        </div>
        {filtered.length === 0 && <p className="empty-state">{text.empty}</p>}
      </section>

      <div className={`converter-overlay ${selectedGame ? "is-open" : ""}`} aria-hidden={!selectedGame}>
        {selectedGame && (
          <section
            className="converter-panel"
            data-testid="convert-panel"
            style={{
              backgroundImage: `linear-gradient(165deg, rgba(8, 12, 20, 0.62), rgba(8, 12, 20, 0.93)), url(${selectedGame.image})`,
            }}
          >
            <div className="converter-top">
              <button type="button" className="back-btn" onClick={closeGame}>
                {text.back}
              </button>
              <h2>{language === "zh" ? selectedGame.nameZh : selectedGame.name}</h2>
              <p>Steam APP ID {selectedGame.appId}</p>
            </div>

            <div className="converter-body">
              <div className="converter-main">
                <div className="direction-switch" role="group" aria-label="direction switch">
                  <button
                    type="button"
                    className={direction === "switch_to_pc" ? "is-active" : ""}
                    onClick={() => setDirection("switch_to_pc")}
                  >
                    {text.switchToPc}
                  </button>
                  <button
                    type="button"
                    className={direction === "pc_to_switch" ? "is-active" : ""}
                    onClick={() => setDirection("pc_to_switch")}
                  >
                    {text.pcToSwitch}
                  </button>
                </div>

                <div
                  className={`dropzone ${isDragging ? "is-dragging" : ""}`}
                  data-testid="dropzone"
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(event) => {
                    event.preventDefault();
                    setDragging(false);
                    const next = event.dataTransfer.files?.[0] ?? null;
                    setNextFile(next);
                  }}
                  onClick={() => inputRef.current?.click()}
                >
                  <input
                    ref={inputRef}
                    className="dropzone-input"
                    type="file"
                    accept=".zip,application/zip"
                    onChange={(event) => setNextFile(event.target.files?.[0] ?? null)}
                  />
                  {!file && (
                    <>
                      <p>{text.dropTitle}</p>
                      <span>{text.dropHint}</span>
                    </>
                  )}
                  {file && (
                    <>
                      <p>{file.name}</p>
                      <span>{text.dropHint}</span>
                    </>
                  )}
                </div>

                <button type="button" className="run-btn" onClick={onConvert} disabled={isConverting}>
                  {isConverting ? text.converting : text.convert}
                </button>

                {error && <p className="error-text">{error}</p>}

                {result && (
                  <a
                    href={result.url}
                    download={result.outputName}
                    className="download-btn"
                    data-testid="convert-result-link"
                  >
                    {text.download}
                  </a>
                )}
              </div>

              {direction === "pc_to_switch" && (
                <aside className="structure-panel" data-testid="structure-panel">
                  <h3>{text.structureTitle}</h3>
                  <p className="structure-label">{text.pcDirLabel}</p>
                  <code>{selectedGame.pcDirExample}</code>

                  <p className="structure-label">{text.inputZipLabel}</p>
                  <ul className="structure-list">
                    {selectedGame.pcToSwitchInputZip.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>

                  <p className="structure-label">{text.outputZipLabel}</p>
                  <ul className="structure-list">
                    {selectedGame.pcToSwitchOutputZip.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </aside>
              )}
            </div>
          </section>
        )}
      </div>

      <footer className="site-credit">
        Powered by{" "}
        <a href="https://github.com/GrayXu" target="_blank" rel="noreferrer">
          @grayxu
        </a>
      </footer>
    </main>
  );
}

export default App;
