export enum MessageSender {
  User = 'user',
  AI = 'ai',
  System = 'system'
}

export interface Message {
  id: string;
  text: string;
  sender: MessageSender;
  timestamp: number;
  isThinking?: boolean;
}

export interface Story {
  id: string;
  title: string;
  content: string;
  answer: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
}

export interface GuessEvaluation {
  complete: boolean;
  message: string;
}

export enum GameState {
  Playing = 'playing',
  Solved = 'solved',
  Revealed = 'revealed'
}
