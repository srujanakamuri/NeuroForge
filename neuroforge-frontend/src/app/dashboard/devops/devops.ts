import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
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
    pipelineStages: PipelineStage[] = [];
  releaseHistory: ReleaseHistory[] = [];
  buildHistory: BuildRecord[] = [];
  metrics: Metrics | null = null;
  isLoading = true;
  constructor(private http: HttpClient, private cdr: ChangeDetectorRef) {}

  ngOnInit(): void {
    this.loadData();
  }

  loadData(): void {
        this.isLoading = true;

    this.http.get<Metrics>(`${this.API_URL}/metrics`).subscribe({
      next: (data) => {
        this.metrics = data;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Error loading metrics', err)
    });

    this.http.get<PipelineStage[]>(`${this.API_URL}/pipeline`).subscribe({
      next: (data) => {
        this.pipelineStages = data || [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Error loading pipeline', err);
        this.pipelineStages = [];
        this.cdr.detectChanges();
      }
    });

        this.http.get<BuildRecord[]>(`${this.API_URL}/builds`).subscribe({
      next: (data) => {
        this.buildHistory = data || [];
        this.cdr.detectChanges();
      },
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

      rollback(releaseId: number): void {
    if (!confirm('Are you sure you want to rollback to this version?')) return;
    
    this.http.post(`${this.API_URL}/rollback/${releaseId}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        alert('Rollback successful!');
        this.loadData();
      },
      error: (err) => alert('Rollback failed')
    });
  }

  approveRelease(releaseId: number): void {
    if (!confirm('Are you sure you want to approve this deployment?')) return;

    this.http.post(`${this.API_URL}/approve/${releaseId}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        alert('Deployment Approved Successfully!');
        this.loadData();
      },
      error: (err) => alert('Failed to approve release')
    });
  }

   failRelease(releaseId: number): void {
    if (!confirm('Are you sure you want to simulate a build failure?')) return;

    this.http.post(`${this.API_URL}/fail/${releaseId}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        alert('Deployment Failed!');
        this.loadData();
      },
      error: (err) => alert('Failed to simulate failure')
    });
  }

  triggerDeployment(): void {
    if (!confirm('Are you sure you want to trigger a new deployment?')) return;

    this.http.post(`${this.API_URL}/deploy`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        alert('Deployment pipeline triggered successfully!');
        this.loadData(); // Reload the pipeline and releases
      },
      error: (err) => {
        console.error('Deploy error:', err);
        alert('Failed to trigger deployment.');
      }
    });
  }
}