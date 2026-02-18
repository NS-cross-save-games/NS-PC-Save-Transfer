import type { GameMeta } from "../data/games";

interface GameCardProps {
  game: GameMeta;
  displayName: string;
  onSelect: (game: GameMeta) => void;
}

export function GameCard({ game, displayName, onSelect }: GameCardProps) {
  return (
    <button
      type="button"
      className="game-card"
      data-testid="game-card"
      onClick={() => onSelect(game)}
      aria-label={`open-${game.id}`}
    >
      <div
        className="game-card-bg"
        style={{ backgroundImage: `linear-gradient(165deg, rgba(10, 12, 16, 0.2), rgba(10, 12, 16, 0.9)), url(${game.image})` }}
      />
      <div className="game-card-content">
        <p className="game-meta">Steam APP ID {game.appId}</p>
        <h2>{displayName}</h2>
      </div>
    </button>
  );
}
