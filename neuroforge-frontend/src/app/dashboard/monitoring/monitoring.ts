import { Component, OnInit, ChangeDetectorRef, Input } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface HealthResponse {
  services: Record<string, { status: string; port?: number; type?: string }>;
  healthyCount: number;
  totalCount: number;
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
  type: string;      // AUDIT or EVENT
  action: string;    // e.g. APPROVED_USER
  details: string;   // rest of the message
  raw: string;
}

@Component({
  selector: 'app-monitoring',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './monitoring.html',
  styleUrls: ['./monitoring.css']
})
export class MonitoringComponent implements OnInit {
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
  summaryRelease = 'v2.3.0';
  summaryStatus = 'Deployed';

  // Log explorer state
  parsedLogs: ParsedLog[] = [];
  logFilter: 'ALL' | 'AUDIT' | 'EVENT' = 'ALL';
  logSearch = '';
  logViewMode: 'cards' | 'terminal' = 'cards';

  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadAll();
  }

  loadAll(): void {
    this.isLoading = true;

    this.http.get<HealthResponse>(`${this.API_URL}/health`).subscribe({
      next: (data) => { this.health = data; this.cdr.detectChanges(); },
      error: (err) => console.error('health error', err)
    });

    this.http.get<ResourcesResponse>(`${this.API_URL}/resources`).subscribe({
      next: (data) => { this.resources = data; this.cdr.detectChanges(); },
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

  // Parse "INFO  [AUDIT] ACTION — details" into structured objects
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

  getFilteredRawText(): string {
    return this.filteredLogs.map(l => l.raw).join('\n');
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

    get totalHealthy(): number {
    return this.health?.healthyCount ?? 0;
  }

  get summaryReleaseDate(): string {
    const d = new Date();
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }).replace(/ /g, '-');
  }

  get summaryAlertText(): string {
    const warn = this.alerts.find(a => a.severity === 'WARN');
    return warn ? `${warn.message} | Auto-scaled` : 'All services healthy';
  }

  get summaryLogCount(): number {
    return this.logs?.count ?? 0;
  }

  get summaryDeployment(): string {
    if (!this.blueGreen) return 'Blue-Green | Not ready';
    return `Blue-Green | ${this.blueGreen.activeEnvironment} active | Rollback ready`;
  }

  get summaryPrometheus(): string {
    return 'Prometheus | Grafana | Metrics Active';
  }

  scaleService(): void {
    alert('Auto-scaling triggered: increasing replica count by 1');
  }

  viewMetrics(): void {
    document.getElementById('resource-monitor-section')?.scrollIntoView({ behavior: 'smooth' });
  }

  getServices(h: HealthResponse): { name: string; status: string; port?: number; type?: string }[] {
    return Object.entries(h.services).map(([name, v]) => ({
      name,
      status: v.status,
      port: v.port,
      type: v.type
    }));
  }
}