import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';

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

@Component({
  selector: 'app-monitoring',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './monitoring.html',
  styleUrls: ['./monitoring.css']
})
export class MonitoringComponent implements OnInit {
  private readonly API_URL = '/api/monitoring';

  health: HealthResponse | null = null;
  resources: ResourcesResponse | null = null;
  uptime: UptimeResponse | null = null;
  blueGreen: BlueGreenResponse | null = null;
  alerts: AlertItem[] = [];
  logs: LogsResponse | null = null;
  isLoading = true;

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

    this.http.get<LogsResponse>(`${this.API_URL}/logs`).subscribe({
      next: (data) => {
        this.logs = data;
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

    switchTraffic(): void {
    if (!confirm('Switch traffic between Blue and Green environments?')) return;

    this.http.post<any>(`${this.API_URL}/switch`, {}).subscribe({
      next: (res) => {
        alert(res.message || 'Traffic switched');
        this.loadAll();
      },
      error: () => alert('Failed to switch traffic')
    });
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

