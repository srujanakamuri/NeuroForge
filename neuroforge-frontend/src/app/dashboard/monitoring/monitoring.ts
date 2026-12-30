import { Component, OnInit, ChangeDetectorRef, Input, OnDestroy } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface HealthResponse {
  services: Record<string, { status: string; port?: number; type?: string; latencyMs?: number }>;
  healthyCount: number;
  totalCount: number;
  avgLatencyMs?: number;
  history?: Record<string, string[]>;
  checkedAt: string;
}
interface ResourcesResponse {
  cpuPercent: number;
  memoryPercent: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  availableProcessors: number;
}
interface UptimeResponse {
  uptimePercent: number;
  mttrMinutes: number;
  uptimeSeconds: number;
  startedAt: string;
}
interface BlueGreenResponse {
  activeEnvironment: string;
  blueVersion: string;
  greenVersion: string;
  totalReleases: number;
  successReleases: number;
}
interface AlertItem {
  severity: string;
  message: string;
  component: string;
  action?: string;
  value?: string;
  threshold?: string;
  timestamp?: string;
}
interface LogsResponse {
  lines: string[];
  count: number;
}
interface RollbackValidationResponse {
  rollbackRunning: boolean;
  rollbackImage: string;
  rollbackPort: number;
  activeEnvironment: string;
  currentVersion: string;
  totalReleases: number;
  successReleases: number;
  message: string;
  checkedAt: string;
}
interface ParsedLog {
  index: number;
  level: string;
  type: string;
  action: string;
  details: string;
  raw: string;
}

@Component({
  selector: 'app-monitoring',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './monitoring.html',
  styleUrls: ['./monitoring.css']
})
export class MonitoringComponent implements OnInit, OnDestroy {
  @Input() section: string | null = null;
  private readonly API_URL = '/api/monitoring';

  health: HealthResponse | null = null;
  resources: ResourcesResponse | null = null;
  uptime: UptimeResponse | null = null;
  blueGreen: BlueGreenResponse | null = null;
  alerts: AlertItem[] = [];
  logs: LogsResponse | null = null;
  rollback: RollbackValidationResponse | null = null;
  isLoading = true;
  isSwitching = false;
  switchMessage = '';

  memoryHistory: number[] = [];
  cpuHistory: number[] = [];
  private timer: any = null;

  parsedLogs: ParsedLog[] = [];
  logFilter: 'ALL' | 'AUDIT' | 'EVENT' = 'ALL';
  logSearch = '';
  logViewMode: 'cards' | 'terminal' = 'cards';

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

     ngOnInit(): void {
    this.loadAll();
    // Auto-refresh health every 5s
    this.timer = setInterval(() => {
      this.http.get<HealthResponse>(`${this.API_URL}/health`).subscribe({
        next: (data) => {
          this.health = data;
          this.cdr.detectChanges();
        }
      });
    }, 5000);
  }

  ngOnDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  tick(): void {
    this.http.get<ResourcesResponse>(`${this.API_URL}/resources`).subscribe({
      next: (data) => {
        this.resources = data;
        this.memoryHistory.push(data.memoryPercent);
        this.cpuHistory.push(data.cpuPercent);
        if (this.memoryHistory.length > 20) this.memoryHistory.shift();
        if (this.cpuHistory.length > 20) this.cpuHistory.shift();
        this.cdr.detectChanges();
      }
    });
  }

  loadAll(): void {
    this.isLoading = true;

    this.http.get<HealthResponse>(`${this.API_URL}/health`).subscribe({
      next: (data) => { this.health = data; this.cdr.detectChanges(); },
      error: (err) => console.error('health error', err)
    });

    this.http.get<ResourcesResponse>(`${this.API_URL}/resources`).subscribe({
      next: (data) => {
        this.resources = data;
        this.memoryHistory.push(data.memoryPercent);
        this.cpuHistory.push(data.cpuPercent);
        if (this.memoryHistory.length > 20) this.memoryHistory.shift();
        if (this.cpuHistory.length > 20) this.cpuHistory.shift();
        this.cdr.detectChanges();
      },
      error: (err) => console.error('resources error', err)
    });

    this.http.get<UptimeResponse>(`${this.API_URL}/uptime`).subscribe({
      next: (data) => { this.uptime = data; this.cdr.detectChanges(); },
      error: (err) => console.error('uptime error', err)
    });

    this.http.get<BlueGreenResponse>(`${this.API_URL}/bluegreen`).subscribe({
      next: (data) => { this.blueGreen = data; this.cdr.detectChanges(); },
      error: (err) => console.error('bluegreen error', err)
    });

    this.http.get<AlertItem[]>(`${this.API_URL}/alerts`).subscribe({
      next: (data) => { this.alerts = data || []; this.cdr.detectChanges(); },
      error: (err) => console.error('alerts error', err)
    });

    this.http.get<RollbackValidationResponse>(`${this.API_URL}/rollback-validation`).subscribe({
      next: (data) => { this.rollback = data; this.cdr.detectChanges(); },
      error: (err) => console.error('rollback validation error', err)
    });

    this.http.get<LogsResponse>(`${this.API_URL}/logs`).subscribe({
      next: (data) => {
        this.logs = data;
        this.parsedLogs = this.parseLogs(data?.lines || []);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('logs error', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  private parseLogs(lines: string[]): ParsedLog[] {
    return lines.map((raw, i) => {
      const m = raw.match(/^(INFO|WARN|ERROR)\s+\[(AUDIT|EVENT)\]\s+([^—]+?)\s+—\s+(.*)$/);
      if (m) {
        return {
          index: i + 1,
          level: m[1],
          type: m[2],
          action: m[3].trim(),
          details: m[4].trim(),
          raw
        };
      }
      return {
        index: i + 1,
        level: 'INFO',
        type: raw.includes('[AUDIT]') ? 'AUDIT' : (raw.includes('[EVENT]') ? 'EVENT' : 'SYSTEM'),
        action: '',
        details: raw,
        raw
      };
    });
  }

  get filteredLogs(): ParsedLog[] {
    return this.parsedLogs.filter(log => {
      if (this.logFilter !== 'ALL' && log.type !== this.logFilter) return false;
      if (this.logSearch.trim()) {
        const q = this.logSearch.toLowerCase();
        return log.raw.toLowerCase().includes(q);
      }
      return true;
    });
  }

  get auditCount(): number {
    return this.parsedLogs.filter(l => l.type === 'AUDIT').length;
  }
  get eventCount(): number {
    return this.parsedLogs.filter(l => l.type === 'EVENT').length;
  }
  get errorCount(): number { return this.alerts.filter(a => a.severity === 'ERROR').length; }
  get warnCount(): number { return this.alerts.filter(a => a.severity === 'WARN').length; }
  get infoCount(): number { return this.alerts.filter(a => a.severity === 'INFO').length; }

  get totalHealthy(): number {
    return this.health?.healthyCount ?? 0;
  }
     get healthPercent(): number {
    if (!this.health || !this.health.totalCount) return 0;
    return Math.round(this.health.healthyCount / this.health.totalCount * 100);
  }
  // Memory trend polyline points (for SVG)
  get memoryPolyline(): string {
    return this.memoryHistory
      .map((v, i) => (i * 200 / Math.max(1, this.memoryHistory.length - 1)) + ',' + (60 - v * 0.55))
      .join(' ');
  }

  get cpuPolyline(): string {
    return this.cpuHistory
      .map((v, i) => (i * 200 / Math.max(1, this.cpuHistory.length - 1)) + ',' + (60 - v * 0.55))
      .join(' ');
  }

  refreshLogs(): void {
    this.http.get<LogsResponse>(`${this.API_URL}/logs`).subscribe({
      next: (data) => {
        this.logs = data;
        this.parsedLogs = this.parseLogs(data?.lines || []);
        this.cdr.detectChanges();
      },
      error: (err) => console.error('logs refresh error', err)
    });
  }

  refreshRollbackStatus(): void {
    this.http.get<RollbackValidationResponse>(`${this.API_URL}/rollback-validation`).subscribe({
      next: (data) => {
        this.rollback = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('rollback refresh error', err)
    });
  }

  switchTraffic(): void {
    if (!confirm('Switch traffic between Blue and Green environments?')) return;

    this.isSwitching = true;
    this.switchMessage = 'Switching traffic... please wait';

    this.http.post<any>(`${this.API_URL}/switch`, {}).subscribe({
      next: (res) => {
        this.isSwitching = false;
        this.switchMessage = res.message || 'Traffic switched';
        this.loadAll();
        setTimeout(() => this.switchMessage = '', 5000);
      },
      error: (err) => {
        this.isSwitching = false;
        const errMsg = err?.error?.message || err?.message || 'unknown error';
        this.switchMessage = 'Failed to switch traffic: ' + errMsg;
        this.loadAll();
        setTimeout(() => this.switchMessage = '', 8000);
      }
    });
  }

    getServices(h: HealthResponse): { name: string; status: string; port?: number; type?: string; latencyMs?: number }[] {
    return Object.entries(h.services).map(([name, v]) => ({
      name,
      status: v.status,
      port: v.port,
      type: v.type,
      latencyMs: v.latencyMs
    }));
  }
}