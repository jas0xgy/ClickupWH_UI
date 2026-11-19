export interface LogEntry {
  timestamp: Date;
  level: 'INFO' | 'DEBUG' | 'ERROR' | 'WARN' | 'AUDIT';
  message: string;
  data?: Record<string, unknown>;
  raw: string;
}

export interface ParsedLog {
  entries: LogEntry[];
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
