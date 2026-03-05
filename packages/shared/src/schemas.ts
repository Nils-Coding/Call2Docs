export interface SessionMeta {
  sessionId: string;
  project: string;
  guildId: string;
  channelId: string;
  startedBy: string;
  startedAt: string;
  endedAt?: string;
  participants: string[];
  tags: TagMarker[];
  status: 'recording' | 'processing' | 'completed' | 'failed';
  audioPath?: string;
  transcriptPath?: string;
  summaryPath?: string;
  decisionsPath?: string;
  todosPath?: string;
}

export interface TagMarker {
  text: string;
  timestamp: string;
  offsetMs: number;
  addedBy: string;
}

export interface TranscriptSegment {
  start: number;
  end: number;
  text: string;
  speaker?: string;
}

export interface MinutesSummary {
  sessionId: string;
  project: string;
  date: string;
  bulletPoints: string[];
  keywords: string[];
}

export interface TodoItem {
  id: number;
  text: string;
  owner?: string;
  deadline?: string;
  done: boolean;
}

export interface DecisionItem {
  id: number;
  text: string;
  context?: string;
}

export interface WorkerRequest {
  audioPath: string;
  project: string;
  sessionId: string;
  sessionDir: string;
  markers: TagMarker[];
  whisperModel?: string;
  whisperDevice?: string;
  whisperComputeType?: string;
}

export interface WorkerResponse {
  success: boolean;
  error?: string;
  transcriptPath?: string;
  summaryPath?: string;
  decisionsPath?: string;
  todosPath?: string;
  keywords: string[];
  segments: TranscriptSegment[];
  summary: MinutesSummary;
  todos: TodoItem[];
  decisions: DecisionItem[];
}

export interface SearchResult {
  sessionId: string;
  project: string;
  date: string;
  snippet: string;
  score: number;
}

export interface IndexEntry {
  sessionId: string;
  project: string;
  date: string;
  content: string;
  keywords: string;
  summary: string;
}
