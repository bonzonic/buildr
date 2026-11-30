import type { Move } from './game/engine';

export interface LeaderRow {
  name: string;
  score: number;
}

export interface DailyInfo {
  date: string;
  username: string | null;
  best: number | null;
  rank: number | null;
  players: number;
  top: LeaderRow[];
}

export interface SubmitRequest {
  date: string;
  moves: Move[];
}

export interface SubmitResponse extends DailyInfo {
  score: number;
  improved: boolean;
}

export interface ErrorResponse {
  status: 'error';
  message: string;
}
