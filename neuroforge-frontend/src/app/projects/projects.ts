import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-projects',
  standalone: true,
  imports: [CommonModule, HttpClientModule, FormsModule],
  templateUrl: './projects.html',
  styleUrls: ['./projects.css']
})
export class ProjectsComponent implements OnInit {
  projects: any[] = [];
  users: any[] = [];
  currentUser: any;

  // Added deadline and priority
  newProject = { projectName: '', description: '', manager: { id: 0 }, deadline: '', priority: 'MEDIUM' };
  selectedProjectId: number | null = null;
  selectedUserId: number | null = null;
  errorMessage = '';

  constructor(private http: HttpClient) {}

  ngOnInit() {
    const userStr = localStorage.getItem('currentUser');
    if (userStr) {
      this.currentUser = JSON.parse(userStr);
      this.newProject.manager.id = this.currentUser.id;
    }
    this.loadProjects();
    this.loadUsers();
  }

  loadProjects() {
    if (!this.currentUser) return;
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

  createProject() {
    if (!this.newProject.projectName || !this.newProject.description) {
      this.errorMessage = "Please fill in all fields.";
      return;
    }
    this.http.post('http://localhost:8080/api/projects', this.newProject).subscribe({
      next: () => {
        alert('Project Created Successfully!');
        // Reset form
        this.newProject = { projectName: '', description: '', manager: { id: this.currentUser.id }, deadline: '', priority: 'MEDIUM' };
        this.loadProjects();
      },
      error: (err) => {
        console.error(err);
        this.errorMessage = "Failed to create project.";
      }
    });
  }

  assignUser() {
    if (!this.selectedProjectId || !this.selectedUserId) {
      alert("Please select both a project and a user.");
      return;
    }
    this.http.post(`http://localhost:8080/api/projects/${this.selectedProjectId}/assign/${this.selectedUserId}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        alert("User assigned to project successfully!");
        this.selectedProjectId = null;
        this.selectedUserId = null;
        this.loadProjects();
      },
      error: (err) => {
        console.error(err);
        alert("Failed to assign user.");
      }
    });
  }
}