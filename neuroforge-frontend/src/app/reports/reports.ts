import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-reports',
  standalone: true,
  imports: [CommonModule, HttpClientModule],
  templateUrl: './reports.html',
  styleUrls: ['./reports.css']
})
export class ReportsComponent implements OnInit {
  totalUsers = 0;
  totalProjects = 0;
  totalTasks = 0;
  completedTasks = 0;
  inProgressTasks = 0;
  todoTasks = 0;
  
  projects: any[] = [];

  constructor(private http: HttpClient) {}

  ngOnInit() {
    this.http.get<any[]>('http://localhost:8080/api/auth/users').subscribe(data => this.totalUsers = data.length);
    
    this.http.get<any[]>('http://localhost:8080/api/projects').subscribe(data => {
      this.projects = data;
      this.totalProjects = data.length;
    });

    // Fetch all tasks by getting tasks for all projects
    this.http.get<any[]>('http://localhost:8080/api/tasks/all').subscribe({
      next: (data) => {
        this.totalTasks = data.length;
        this.completedTasks = data.filter((t: any) => t.status === 'COMPLETED').length;
        this.inProgressTasks = data.filter((t: any) => t.status === 'IN_PROGRESS').length;
        this.todoTasks = data.filter((t: any) => t.status === 'TODO').length;
      },
      error: (err) => console.error(err)
    });
  }

  // Helper for percentage bar widths
  getPercent(value: number, total: number): string {
    if (total === 0) return '0%';
    return (value / total * 100) + '%';
  }
}