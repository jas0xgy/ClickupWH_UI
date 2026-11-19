export interface LogEntry {
  timestamp: Date;
  level: 'INFO' | 'DEBUG' | 'ERROR' | 'WARN' | 'AUDIT';
  message: string;
  data?: Record<string, unknown>;
  raw: string;
}

export interface ParsedEvent {
  timestamp: Date;
  event: string;
  taskId?: string;
  webhookId?: string;
  user?: string;
  changes?: unknown[];
  raw: LogEntry;
}

export interface ParsedLog {
  entries: LogEntry[];
  events: ParsedEvent[];
  total: number;
}

export interface FilterCriteria {
  searchText?: string;
  logLevel?: string[];
  dateRange?: {
    start: Date;
    end: Date;
  };
  tags?: string[];
}

export interface EventFilterCriteria {
  searchText?: string;
  user?: string;
  taskId?: string;
  webhookId?: string;
  eventType?: string;
  dateRange?: {
    start: Date;
    end: Date;
  };
}
