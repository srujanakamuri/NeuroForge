import { Component, OnInit, ChangeDetectorRef, Output, EventEmitter } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CommonModule } from '@angular/common';

interface PipelineStage {
  id: number;
  stageName: string;
  status: string;
  executionTimeMs: number;
}

interface ReleaseHistory {
  id: number;
  version: string;
  releaseDate: string;
  status: string;
}

interface Metrics {
  dailyBuilds: number;
  successRate: number;
  avgDeploymentTime: number;
  buildStages: number;
}

interface BuildRecord {
  id: number;
  buildNumber: string;
  branch: string;
  status: string;
  durationSeconds: number;
  createdAt: string;
}

@Component({
  selector: 'app-devops',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './devops.html',
  styleUrls: ['./devops.css']
})
export class DevopsComponent implements OnInit {

  private readonly API_URL = '/api/devops';
  private readonly MONITORING_URL = '/api/monitoring';

  pipelineStages: PipelineStage[] = [];
  releaseHistory: ReleaseHistory[] = [];
  buildHistory: BuildRecord[] = [];
  metrics: Metrics | null = null;
  isLoading = true;

    // Rollback status message (inline banner instead of alert)
  actionMessage = '';
  actionError = '';
  isRollingBack = false;

  @Output() navigateToRollback = new EventEmitter<void>();
     get releaseCounts() {
    const h = this.releaseHistory || [];
    return {
      success: h.filter(r => r.status === 'SUCCESS').length,
      failed: h.filter(r => r.status === 'FAILED' || r.status === 'ABORTED').length,
      rolledBack: h.filter(r => r.status === 'ROLLED_BACK').length,
      inProgress: h.filter(r => r.status === 'IN_PROGRESS').length,
      total: h.length
    };
  }
  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
    this.isLoading = true;

    this.http.get<Metrics>(`${this.API_URL}/metrics`).subscribe({
      next: (data) => { this.metrics = data; this.cdr.detectChanges(); },
      error: (err) => console.error('Error loading metrics', err)
    });

    this.http.get<PipelineStage[]>(`${this.API_URL}/pipeline`).subscribe({
      next: (data) => { this.pipelineStages = data || []; this.cdr.detectChanges(); },
      error: (err) => { console.error('Error loading pipeline', err); this.pipelineStages = []; this.cdr.detectChanges(); }
    });

    this.http.get<BuildRecord[]>(`${this.API_URL}/builds`).subscribe({
      next: (data) => { this.buildHistory = data || []; this.cdr.detectChanges(); },
      error: (err) => console.error('Error loading builds', err)
    });

    this.http.get<ReleaseHistory[]>(`${this.API_URL}/releases`).subscribe({
      next: (data) => {
        this.releaseHistory = data || [];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading releases', err);
        this.releaseHistory = [];
        this.isLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  // Rollback: first call /api/devops/rollback/{id}, then trigger blue-green switch
  rollback(releaseId: number): void {
    if (!confirm('Are you sure you want to rollback to this version?')) return;

    this.isRollingBack = true;
    this.actionMessage = '';
    this.actionError = '';

    this.http.post(`${this.API_URL}/rollback/${releaseId}`, {}, { responseType: 'text' }).subscribe({
            next: () => {
        // Also switch the blue-green container so Monitoring section shows the rolled-back image
        this.http.post<any>(`${this.MONITORING_URL}/switch`, {}).subscribe({
                    next: (res) => {
            this.isRollingBack = false;
            this.actionMessage = '✅ Rollback successful — health check passed on :8083. ' + (res?.message || '');
            this.loadData();
            setTimeout(() => this.actionMessage = '', 8000);

            alert('✅ Rollback complete — old version is healthy on port 8083. Opening Rollback Validation...');
            this.navigateToRollback.emit();
          },
                    error: (err) => {
            this.isRollingBack = false;
            const errMsg = err?.error?.message || err?.message || 'unknown error';
            this.actionMessage = '';
            this.actionError = '⚠️ Rollback health check failed: ' + errMsg;
            this.loadData();
            setTimeout(() => { this.actionMessage = ''; this.actionError = ''; }, 10000);
          }
        });
      },
      error: (err) => {
        this.isRollingBack = false;
        this.actionError = 'Rollback failed: ' + (err?.error?.message || err?.message || 'unknown error');
        setTimeout(() => this.actionError = '', 6000);
      }
    });
  }

  approveRelease(releaseId: number): void {
    if (!confirm('Are you sure you want to approve this deployment?')) return;

    this.http.post(`${this.API_URL}/approve/${releaseId}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        this.actionMessage = 'Deployment Approved Successfully!';
        this.loadData();
        setTimeout(() => this.actionMessage = '', 5000);
      },
      error: (err) => {
        this.actionError = 'Failed to approve release';
        setTimeout(() => this.actionError = '', 5000);
      }
    });
  }

  failRelease(releaseId: number): void {
    if (!confirm('Are you sure you want to simulate a build failure?')) return;

    this.http.post(`${this.API_URL}/fail/${releaseId}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        this.actionMessage = 'Deployment Failed!';
        this.loadData();
        setTimeout(() => this.actionMessage = '', 5000);
      },
      error: (err) => {
        this.actionError = 'Failed to simulate failure';
        setTimeout(() => this.actionError = '', 5000);
      }
    });
  }

  triggerDeployment(): void {
    if (!confirm('Are you sure you want to trigger a new deployment?')) return;

    this.http.post(`${this.API_URL}/deploy`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        this.actionMessage = 'Deployment pipeline triggered successfully!';
        this.loadData();
        setTimeout(() => this.actionMessage = '', 5000);
      },
      error: (err) => {
        console.error('Deploy error:', err);
        this.actionError = 'Failed to trigger deployment.';
        setTimeout(() => this.actionError = '', 5000);
      }
    });
  }
}