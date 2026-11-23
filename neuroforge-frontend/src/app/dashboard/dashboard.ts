
import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { FilterStatusPipe } from '../filter.pipe';

interface DashboardUser {
  id: number;
  name: string;
  role: string;
}

interface DashboardProject {
  id: number;
  projectName: string;
  description?: string;
  status?: string;
}

interface DashboardTask {
  id: number;
  title: string;
  description?: string;
  status: string;
  assignedUser?: DashboardUser;
  project?: {
    id: number;
  };
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    HttpClientModule,
    FilterStatusPipe
  ],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class DashboardComponent implements OnInit {

  private readonly API_URL = 'http://localhost:8080/api';

  currentUser: DashboardUser | null = null;

  users: DashboardUser[] = [];
  pendingUsers: DashboardUser[] = [];
  projects: DashboardProject[] = [];

  dashboardTasks: DashboardTask[] = [];
  tasks: DashboardTask[] = [];

  activeSection = 'overview';
  today = new Date();

  isLoading = false;
  actionInProgress = false;

  successMessage = '';
  errorMessage = '';

  totalUsers = 0;
  totalProjects = 0;
  pendingApprovals = 0;

  selectedProjectId: number | null = null;
  selectedUserId: number | null = null;
  selectedProjectForTasks: number | null = null;
  selectedManagerId: number | null = null;

  newProject = {
    projectName: '',
    description: '',
    manager: { id: 0 }
  };

  newTask = {
    title: '',
    description: '',
    project: { id: 0 },
    assignedUser: { id: 0 }
  };

  constructor(
    private http: HttpClient,
    private router: Router
  ) {}

  // CURRENT USER ROLE
  get userRole(): string {
    return (this.currentUser?.role || '')
      .trim()
      .toUpperCase();
  }

  // GET PROJECT MANAGERS
  get projectManagers(): DashboardUser[] {
    return this.users.filter(
      user => user.role?.trim().toUpperCase() === 'PROJECT_MANAGER'
    );
  }

  // ROLE-BASED MENUS
  get menuItems() {
    const menus: Record<string, any[]> = {

      ADMIN: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'users', label: 'User Management', icon: '👥' },
        { id: 'roles', label: 'Roles & Permissions', icon: '🛡️' },
        { id: 'projects', label: 'All Projects', icon: '📁' },
        { id: 'tasks', label: 'Task Management', icon: '✅' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' },
        { id: 'audit', label: 'Audit Logs', icon: '📝' }
      ],

      PROJECT_MANAGER: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'My Projects', icon: '📁' },
        { id: 'tasks', label: 'Team Tasks', icon: '✅' },
        { id: 'users', label: 'Team Members', icon: '👥' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ],

      DEVELOPER: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'My Projects', icon: '📁' },
        { id: 'tasks', label: 'My Development Tasks', icon: '💻' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ],

      TESTER: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'Assigned Projects', icon: '📁' },
        { id: 'tasks', label: 'Testing Tasks', icon: '🧪' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ],

      DEVOPS: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'Projects', icon: '📁' },
        { id: 'tasks', label: 'Deployment Tasks', icon: '⚙️' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ]
    };

    return menus[this.userRole] || [];
  }

  // INITIALIZATION
  ngOnInit(): void {
    const userStr = localStorage.getItem('currentUser');

    if (!userStr) {
      this.router.navigate(['/login']);
      return;
    }

    try {
      this.currentUser = JSON.parse(userStr);

      if (!this.currentUser?.id) {
        localStorage.removeItem('currentUser');
        this.router.navigate(['/login']);
        return;
      }

      this.loadDashboardData();

    } catch {
      localStorage.removeItem('currentUser');
      this.router.navigate(['/login']);
    }
  }

  // LOAD ALL DASHBOARD DATA
  loadDashboardData(): void {
    this.isLoading = true;

    if (
      this.userRole === 'ADMIN' ||
      this.userRole === 'PROJECT_MANAGER'
    ) {
      this.loadUsers();
    }

    if (this.userRole === 'ADMIN') {
      this.loadPendingUsers();
    }

    this.loadProjects();
  }

  // NAVIGATION
  navigateTo(section: string): void {
    this.activeSection = section;

    this.successMessage = '';
    this.errorMessage = '';

    if (section === 'overview') {
      this.loadDashboardTasks();
    }

    if (section === 'users') {
      this.loadUsers();

      if (this.userRole === 'ADMIN') {
        this.loadPendingUsers();
      }
    }

    if (section === 'projects') {
      this.loadProjects();
    }

    if (section === 'tasks') {
      this.tasks = [];
      this.selectedProjectForTasks = null;
    }
  }

  getSectionTitle(): string {
    return this.menuItems.find(
      item => item.id === this.activeSection
    )?.label || 'Dashboard';
  }

  // ROLE PERMISSIONS
  canCreateProject(): boolean {
    return ['ADMIN', 'PROJECT_MANAGER']
      .includes(this.userRole);
  }

  canManageProjects(): boolean {
    return ['ADMIN', 'PROJECT_MANAGER']
      .includes(this.userRole);
  }

  canManageTasks(): boolean {
    return ['ADMIN', 'PROJECT_MANAGER']
      .includes(this.userRole);
  }

  canUpdateTasks(): boolean {
    return [
      'ADMIN',
      'PROJECT_MANAGER',
      'DEVELOPER',
      'TESTER',
      'DEVOPS'
    ].includes(this.userRole);
  }

  // LOAD PROJECTS BASED ON ROLE
  loadProjects(): void {
    if (!this.currentUser) return;

    let url = '';

    if (this.userRole === 'ADMIN') {
      url = `${this.API_URL}/projects`;
    } else if (this.userRole === 'PROJECT_MANAGER') {
      url = `${this.API_URL}/projects/manager/${this.currentUser.id}`;
    } else {
      url = `${this.API_URL}/projects/user/${this.currentUser.id}`;
    }

    this.http.get<DashboardProject[]>(url).subscribe({
      next: data => {
        this.projects = data || [];
        this.totalProjects = this.projects.length;

        this.loadDashboardTasks();

        this.isLoading = false;
      },
      error: error => {
        console.error('Project loading error:', error);

        this.projects = [];
        this.totalProjects = 0;
        this.dashboardTasks = [];
        this.tasks = [];

        this.isLoading = false;

        this.showError(
          'Unable to load projects. Check backend connection.'
        );
      }
    });
  }

  // FILTER TASKS BASED ON ROLE
  filterTasksByRole(
    taskList: DashboardTask[]
  ): DashboardTask[] {

    if (!this.currentUser) {
      return [];
    }

    if (this.userRole === 'ADMIN') {
      return taskList;
    }

    if (this.userRole === 'PROJECT_MANAGER') {
      const projectIds = this.projects.map(
        project => project.id
      );

      return taskList.filter(task =>
        projectIds.includes(task.project?.id ?? -1)
      );
    }

    return taskList.filter(task =>
      task.assignedUser?.id === this.currentUser?.id
    );
  }

  // LOAD TASKS FOR DASHBOARD STATISTICS
  loadDashboardTasks(): void {
    this.http.get<DashboardTask[]>(
      `${this.API_URL}/tasks/all`
    ).subscribe({
      next: data => {
        this.dashboardTasks = this.filterTasksByRole(
          data || []
        );
      },
      error: error => {
        console.error(
          'Dashboard task loading error:',
          error
        );

        this.dashboardTasks = [];
      }
    });
  }

  // LOAD USERS
  loadUsers(): void {
    this.http.get<DashboardUser[]>(
      `${this.API_URL}/auth/users`
    ).subscribe({
      next: data => {
        this.users = data || [];
        this.totalUsers = this.users.length;
      },
      error: error => {
        console.error('User loading error:', error);
        this.showError('Unable to load users.');
      }
    });
  }

  // LOAD PENDING USERS
  loadPendingUsers(): void {
    if (this.userRole !== 'ADMIN') return;

    this.http.get<DashboardUser[]>(
      `${this.API_URL}/auth/pending`
    ).subscribe({
      next: data => {
        this.pendingUsers = data || [];
        this.pendingApprovals = this.pendingUsers.length;
      },
      error: error => {
        console.error('Pending users error:', error);

        this.pendingUsers = [];
        this.pendingApprovals = 0;
      }
    });
  }

  // APPROVE USER
  approveUser(userId: number): void {
    if (
      this.userRole !== 'ADMIN' ||
      this.actionInProgress
    ) {
      return;
    }

    this.actionInProgress = true;

    this.http.post(
      `${this.API_URL}/auth/approve/${userId}`,
      {},
      { responseType: 'text' }
    ).subscribe({
      next: () => {
        this.actionInProgress = false;

        this.showSuccess(
          'User approved successfully!'
        );

        this.loadPendingUsers();
        this.loadUsers();
      },
      error: error => {
        console.error('Approval error:', error);

        this.actionInProgress = false;
        this.showError('Failed to approve user.');
      }
    });
  }

  // CREATE PROJECT
  createProject(): void {

    if (!this.canCreateProject()) {
      this.showError(
        'You do not have permission to create projects.'
      );
      return;
    }

    if (
      !this.newProject.projectName.trim() ||
      !this.newProject.description.trim()
    ) {
      this.showError(
        'Enter project name and description.'
      );
      return;
    }

    if (!this.currentUser || this.actionInProgress) {
      return;
    }

    // Admin selects a Project Manager.
    // Project Manager creates a project under their own account.
    const managerId =
      this.userRole === 'ADMIN'
        ? this.selectedManagerId
        : this.currentUser.id;

    if (!managerId) {
      this.showError('Please select a Project Manager.');
      return;
    }

    const projectData = {
      ...this.newProject,
      manager: {
        id: managerId
      }
    };

    this.actionInProgress = true;

    this.http.post(
      `${this.API_URL}/projects`,
      projectData
    ).subscribe({
      next: () => {
        this.actionInProgress = false;

        this.newProject = {
          projectName: '',
          description: '',
          manager: {
            id: this.currentUser!.id
          }
        };

        this.selectedManagerId = null;

        this.showSuccess(
          'Project created successfully!'
        );

        this.loadProjects();
      },
      error: error => {
        console.error(
          'Project creation error:',
          error
        );

        this.actionInProgress = false;

        this.showError(
          error.error || 'Failed to create project.'
        );
      }
    });
  }

  // ASSIGN USER TO PROJECT
  assignUser(): void {
    if (!this.canManageProjects()) return;

    if (
      this.selectedProjectId === null ||
      this.selectedUserId === null
    ) {
      this.showError(
        'Select a project and a user.'
      );
      return;
    }

    if (this.actionInProgress) return;

    this.actionInProgress = true;

    this.http.post(
      `${this.API_URL}/projects/${this.selectedProjectId}/assign/${this.selectedUserId}`,
      {},
      { responseType: 'text' }
    ).subscribe({
      next: () => {
        this.actionInProgress = false;

        this.selectedProjectId = null;
        this.selectedUserId = null;

        this.showSuccess(
          'Team member assigned successfully!'
        );

        this.loadProjects();
      },
      error: error => {
        console.error('Assignment error:', error);

        this.actionInProgress = false;
        this.showError(
          'Failed to assign team member.'
        );
      }
    });
  }

  // TASK PROJECT SELECTION
  onTaskProjectChange(value: string): void {
    if (!value) {
      this.selectedProjectForTasks = null;
      this.tasks = [];
      return;
    }

    const id = Number(value);

    if (!Number.isFinite(id) || id <= 0) {
      this.showError('Invalid project selected.');
      return;
    }

    this.loadTasks(id);
  }

  // LOAD TASKS FOR SELECTED PROJECT
  loadTasks(projectId: number): void {
    this.http.get<DashboardTask[]>(
      `${this.API_URL}/tasks/project/${projectId}`
    ).subscribe({
      next: data => {
        this.tasks = this.filterTasksByRole(
          data || []
        );

        this.selectedProjectForTasks = projectId;
      },
      error: error => {
        console.error('Task loading error:', error);

        this.tasks = [];
        this.showError(
          'Unable to load project tasks.'
        );
      }
    });
  }

  // CREATE TASK
  createTask(): void {
    if (!this.canManageTasks()) return;

    if (
      this.selectedProjectForTasks === null ||
      !this.newTask.title.trim() ||
      !this.newTask.assignedUser.id
    ) {
      this.showError(
        'Select a project, task title and team member.'
      );
      return;
    }

    if (this.actionInProgress) return;

    this.newTask.project.id =
      this.selectedProjectForTasks;

    this.actionInProgress = true;

    this.http.post(
      `${this.API_URL}/tasks`,
      this.newTask
    ).subscribe({
      next: () => {
        this.actionInProgress = false;

        const projectId =
          this.selectedProjectForTasks!;

        this.newTask = {
          title: '',
          description: '',
          project: { id: 0 },
          assignedUser: { id: 0 }
        };

        this.showSuccess(
          'Task created successfully!'
        );

        this.loadTasks(projectId);
        this.loadDashboardTasks();
      },
      error: error => {
        console.error('Task creation error:', error);

        this.actionInProgress = false;
        this.showError('Failed to create task.');
      }
    });
  }

  // UPDATE TASK STATUS
  updateTaskStatus(
    taskId: number,
    newStatus: string
  ): void {

    if (
      !this.canUpdateTasks() ||
      this.actionInProgress
    ) {
      return;
    }

    this.actionInProgress = true;

    this.http.put(
      `${this.API_URL}/tasks/${taskId}/status/${newStatus}`,
      {},
      { responseType: 'text' }
    ).subscribe({
      next: () => {
        this.actionInProgress = false;

        this.showSuccess(
          'Task status updated successfully!'
        );

        this.loadDashboardTasks();

        if (this.selectedProjectForTasks !== null) {
          this.loadTasks(
            this.selectedProjectForTasks
          );
        }
      },
      error: error => {
        console.error(
          'Task status update error:',
          error
        );

        this.actionInProgress = false;
        this.showError(
          'Unable to update task status.'
        );
      }
    });
  }

  // TASK STATISTICS
  get taskStats() {
    const normalize = (status?: string) =>
      (status || '')
        .toUpperCase()
        .replace(/[\s-]+/g, '_');

    return {
      todo: this.dashboardTasks.filter(
        task => normalize(task.status) === 'TODO'
      ).length,

      inProgress: this.dashboardTasks.filter(
        task => normalize(task.status) === 'IN_PROGRESS'
      ).length,

      completed: this.dashboardTasks.filter(
        task => normalize(task.status) === 'COMPLETED'
      ).length
    };
  }

  // ROLE STATISTICS
  get roleCounts() {
    const roles = [
      'ADMIN',
      'DEVELOPER',
      'TESTER',
      'DEVOPS',
      'PROJECT_MANAGER'
    ];

    return roles.map(role => ({
      name: role,
      count: this.users.filter(
        user => user.role?.trim().toUpperCase() === role
      ).length
    }));
  }

  getRolePercentage(count: number): number {
    return this.totalUsers > 0
      ? count / this.totalUsers * 100
      : 0;
  }

  // GET USER INITIALS
  getInitials(name?: string): string {
    if (!name) return 'U';

    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part =>
        part.charAt(0).toUpperCase()
      )
      .join('');
  }

  // SUCCESS MESSAGE
  showSuccess(message: string): void {
    this.successMessage = message;
    this.errorMessage = '';
  }

  // ERROR MESSAGE
  showError(message: string): void {
    this.errorMessage = message;
    this.successMessage = '';
  }

  // LOGOUT
  logout(): void {
    localStorage.removeItem('currentUser');
    this.router.navigate(['/login']);
  }
}
