import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-tasks',
  standalone: true,
  imports: [CommonModule, HttpClientModule, FormsModule],
  templateUrl: './tasks.html',
  styleUrls: ['./tasks.css']
})
export class TasksComponent implements OnInit {
  projects: any[] = [];
  users: any[] = [];
  tasks: any[] = [];
  selectedProjectId: number | null = null;
  selectedProjectName = '';
  
  newTask = { title: '', description: '', project: { id: 0 }, assignedUser: { id: 0 }, priority: 'MEDIUM', dueDate: '' };
  currentUser: any;

  constructor(private http: HttpClient) {}

  ngOnInit() {
    const userStr = localStorage.getItem('currentUser');
    if (userStr) {
      this.currentUser = JSON.parse(userStr);
    }
    this.loadProjects();
    this.loadUsers();
  }

  loadProjects() {
    const url = this.currentUser.role === 'ADMIN' 
      ? 'http://localhost:8080/api/projects' 
      : `http://localhost:8080/api/projects/user/${this.currentUser.id}`;

    this.http.get<any[]>(url).subscribe({
      next: (data) => this.projects = data,
      error: (err) => console.error(err)
    });
  }

  loadUsers() {
    this.http.get<any[]>('http://localhost:8080/api/auth/users').subscribe({
      next: (data) => this.users = data,
      error: (err) => console.error(err)
    });
  }

  loadTasks(projectId: number) {
    this.selectedProjectId = projectId;
    const project = this.projects.find(p => p.id === projectId);
    this.selectedProjectName = project ? project.projectName : '';

    this.http.get<any[]>(`http://localhost:8080/api/tasks/project/${projectId}`).subscribe({
      next: (data) => {
        // Filter: Admin sees all, others see only their tasks
        if (this.currentUser.role === 'ADMIN') {
          this.tasks = data;
        } else {
          this.tasks = data.filter(t => t.assignedUser && t.assignedUser.id === this.currentUser.id);
        }
      },
      error: (err) => console.error(err)
    });
  }

  createTask() {
    if (!this.newTask.title || !this.newTask.assignedUser.id) {
      alert("Please enter a title and select a user.");
      return;
    }
    this.newTask.project.id = this.selectedProjectId!;

    this.http.post('http://localhost:8080/api/tasks', this.newTask).subscribe({
      next: () => {
        alert('Task created!');
        this.loadTasks(this.selectedProjectId!); 
        this.newTask = { title: '', description: '', project: { id: 0 }, assignedUser: { id: 0 }, priority: 'MEDIUM', dueDate: '' };
      },
      error: (err) => console.error(err)
    });
  }

  updateTaskStatus(taskId: number, newStatus: string) {
    this.http.put(`http://localhost:8080/api/tasks/${taskId}/status/${newStatus}`, {}, { responseType: 'text' }).subscribe({
      next: () => this.loadTasks(this.selectedProjectId!),
      error: (err) => console.error(err)
    });
  }
}