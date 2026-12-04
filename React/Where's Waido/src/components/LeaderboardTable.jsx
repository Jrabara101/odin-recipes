import { Trophy } from 'lucide-react';
import { formatDuration, formatShortDate } from '../utils/formatters.js';

export function LeaderboardTable({ scores, highlightScoreId = null, emptyAction = null }) {
  if (!scores || scores.length === 0) {
    return (
      <div className="empty-board">
        <Trophy size={32} aria-hidden="true" />
        <p>No verified times recorded for this scene yet. Be the first to claim #1!</p>
        {emptyAction}
      </div>
    );
  }

  return (
    <table className="leaderboard-table">
      <thead>
        <tr>
          <th scope="col">Rank</th>
          <th scope="col">Spotter</th>
          <th scope="col">Verified Time</th>
          <th scope="col">Date</th>
        </tr>
      </thead>
      <tbody>
        {scores.map((entry) => {
          const rankClass =
            entry.rank <= 3 ? `rank-pill rank-${entry.rank}` : 'rank-pill';
          const isHighlighted = highlightScoreId !== null && entry.id === highlightScoreId;
          return (
            <tr key={entry.id} className={isHighlighted ? 'highlight-row' : undefined}>
              <td>
                <span className={rankClass}>#{entry.rank}</span>
              </td>
              <td>
                <strong>{entry.playerName}</strong>
              </td>
              <td className="mono-time">{formatDuration(entry.durationMs)}</td>
              <td>{formatShortDate(entry.createdAt)}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
