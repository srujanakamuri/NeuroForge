import { DevopsComponent } from './devops/devops';
import { MonitoringComponent } from './monitoring/monitoring';
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { HttpClient, HttpClientModule, HttpHeaders } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

interface DashboardUser {
  id: number;
  name: string;
  role: string;
  email?: string; // <--- ADD THIS LINE
}

interface DashboardProject {
  id: number;
  projectName: string;
  description?: string;
  status?: string;
}

interface DashboardSprint {
  id: number;
  name: string;
  goal: string;
  startDate: string;
  endDate: string;
  status: string;
}

interface DashboardTask {
  id: number;
  title: string;
  description?: string;
  status: string;
  priority?: string;
  dueDate?: string;
   storyPoints?: number;
  assignedUser?: DashboardUser;
  project?: {
    id: number;
  };
  sprint?: {
    id: number;
    name: string;
  };
}
interface SystemEvent {
  id: number;
  eventType: string;
  details: string;
  timestamp: string;
}
interface AuditLog {
  id: number;
  action: string;
  performedBy: string;
  details: string;
  timestamp?: string;
}

@Component({
  selector: 'app-dashboard',
  standalone: true,
    imports: [
    CommonModule,
    FormsModule,
    HttpClientModule,
    DevopsComponent,
    MonitoringComponent
  ],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.css']
})
export class DashboardComponent implements OnInit {

 private readonly API_URL = '/api';

  currentUser: DashboardUser | null = null;

  users: DashboardUser[] = [];
  pendingUsers: DashboardUser[] = [];
  projects: DashboardProject[] = [];
  auditLogs: AuditLog[] = [];

    dashboardTasks: DashboardTask[] = [];
  tasks: DashboardTask[] = [];
  systemEvents: SystemEvent[] = []; // <--- ADD THIS LINE
    isLoadingTasks  = false;

  // Sprint / Kanban summary panel fields
  selectedSprintForSummary: number | null = null;
  kanbanEventMessage = 'Kafka: No task events yet';

  // NEW: For Viewing Team Members
  selectedProjectMembers: DashboardUser[] = [];
  viewingProjectMembers: boolean = false;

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
  lastSelectedProjectForTasks: number | null = null;
  selectedManagerId: number | null = null;
  selectedProjectForTeam: number | null = null;
  projectTeamMembers: DashboardUser[] = [];
  isLoadingTeam = false;

    sprints: DashboardSprint[] = [];

  newProject = {
    projectName: '',
    description: '',
    manager: { id: 0 }
  };

  newSprint = { name: '', goal: '', startDate: '', endDate: '', status: 'PLANNED' };

      newTask = {
    title: '',
    description: '',
    priority: 'MEDIUM',
    dueDate: '',
    storyPoints: 0,
    project: { id: 0 },
    assignedUser: { id: 0 },
    sprint: { id: 0 }
  };

 constructor(
  private http: HttpClient,
  private router: Router,
  private cdr: ChangeDetectorRef
) {}

  get userRole(): string {
    return (this.currentUser?.role || '').trim().toUpperCase();
  }

  get projectManagers(): DashboardUser[] {
    return this.users.filter(
      user => user.role?.trim().toUpperCase() === 'PROJECT_MANAGER'
    );
  }

    get menuItems() {
    const menus: Record<string, any[]> = {
      ADMIN: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'users', label: 'User Management', icon: '👥' },
        { id: 'roles', label: 'Roles & Permissions', icon: '🛡️' },
        { id: 'projects', label: 'All Projects', icon: '📁' },
        { id: 'tasks', label: 'Task Management', icon: '✅' },
        { id: 'kanban', label: 'Kanban Board', icon: '🗂️' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' },
        { id: 'audit', label: 'Audit Logs', icon: '📝' }
      ],
      PROJECT_MANAGER: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'My Projects', icon: '📁' },
        { id: 'tasks', label: 'Team Tasks', icon: '✅' },
        { id: 'kanban', label: 'Kanban Board', icon: '🗂️' },
        { id: 'users', label: 'Team Members', icon: '👥' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ],
      DEVELOPER: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'My Projects', icon: '📁' },
        { id: 'tasks', label: 'My Development Tasks', icon: '💻' },
        { id: 'kanban', label: 'Kanban Board', icon: '🗂️' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ],
      TESTER: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'Assigned Projects', icon: '📁' },
        { id: 'tasks', label: 'Testing Tasks', icon: '🧪' },
        { id: 'kanban', label: 'Kanban Board', icon: '🗂️' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ],
                 DEVOPS: [
        { id: 'overview', label: 'Overview', icon: '📊' },
        { id: 'projects', label: 'Projects', icon: '📁' },
        { id: 'kanban', label: 'Kanban Board', icon: '🗂️' },
        { id: 'health', label: 'Service Health', icon: '🩺' },
        { id: 'resources', label: 'Resource Monitoring', icon: '📈' },
        { id: 'bluegreen', label: 'Blue-Green Deployment', icon: '🔵' },
        { id: 'alerts', label: 'Alert Management', icon: '⚠️' },
        { id: 'logs', label: 'Log Analysis', icon: '📜' },
        { id: 'rollback', label: 'Rollback Validation', icon: '↩️' },
        { id: 'notifications', label: 'Notifications', icon: '🔔' }
      ]
    };
    return menus[this.userRole] || [];
  }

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

   loadDashboardData(): void {
    this.isLoading = true;
    this.loadSprints();
    
    if (this.userRole === 'ADMIN' || this.userRole === 'PROJECT_MANAGER') {
      this.loadUsers();
    }
    if (this.userRole === 'ADMIN') {
      this.loadPendingUsers();
    }
    
    this.loadProjects();
  }

     navigateTo(section: string): void {
  this.activeSection = section;
  this.isLoading = false;

  this.successMessage = '';
  this.errorMessage = '';
  this.viewingProjectMembers = false;

  if (section === 'overview') {
    this.loadDashboardTasks();
  }

    if (section === 'users') {
    if (this.userRole === 'ADMIN') {
      this.loadUsers();
      this.loadPendingUsers();
    } else if (this.userRole === 'PROJECT_MANAGER') {
      this.selectedProjectForTeam = null;
      this.projectTeamMembers = [];
    }
  }

  if (section === 'projects') {
    this.loadProjects();
  }

       if (section === 'tasks') {
    this.selectedProjectForTasks = null;
    this.lastSelectedProjectForTasks = null;
    this.tasks = [];
    this.isLoadingTasks = false;
    this.loadSprints();
  }

      if (section === 'kanban') {
    this.selectedProjectForTasks = null;
    this.lastSelectedProjectForTasks = null;
    this.tasks = [];
    this.isLoadingTasks = false;
    this.selectedSprintForSummary = null;
    this.loadSprints();

    // Load ALL tasks so the Kanban board is populated immediately
    this.isLoadingTasks = true;
    this.http.get<DashboardTask[]>(`${this.API_URL}/tasks/all`).subscribe({
      next: data => {
        // normalize status
        const cleaned = (data || []).map(t => {
          const s = (t.status || '').trim().toUpperCase().replace(/[\s-]+/g, '_');
          return { ...t, status: s };
        });
        this.tasks = cleaned;
        this.isLoadingTasks = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Kanban task load error', err);
        this.tasks = [];
        this.isLoadingTasks = false;
      }
    });
  }

    if (section === 'audit' && this.userRole === 'ADMIN') {
    this.loadAuditLogs();
  }

    if (section === 'notifications') {
    this.loadSystemEvents();
  }

  // Milestone 4 — dashboard sections (rendered by <app-monitoring>)
  if (['health','resources','bluegreen','alerts','logs','rollback'].includes(section)) {
    // no extra backend call needed — MonitoringComponent loads automatically
    this.isLoading = false;
  }
}

  getSectionTitle(): string {
    return this.menuItems.find(item => item.id === this.activeSection)?.label || 'Dashboard';
  }

  canCreateProject(): boolean {
    return ['ADMIN', 'PROJECT_MANAGER'].includes(this.userRole);
  }

  canManageProjects(): boolean {
    return ['ADMIN', 'PROJECT_MANAGER'].includes(this.userRole);
  }

  canManageTasks(): boolean {
    return ['ADMIN', 'PROJECT_MANAGER'].includes(this.userRole);
  }

  canUpdateTasks(): boolean {
    return ['DEVELOPER', 'TESTER', 'DEVOPS'].includes(this.userRole);
  }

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
      },
      error: error => {
        console.error('Project loading error:', error);
        this.projects = [];
        this.totalProjects = 0;
        this.dashboardTasks = [];
        this.tasks = [];
        this.isLoading = false;
        this.showError('Unable to load projects. Check backend connection.');
      }
    });
  }

    filterTasksByRole(taskList: DashboardTask[]): DashboardTask[] {
    if (!this.currentUser) return [];
    // On the dedicated Kanban board, show ALL tasks so the board is never empty
    if (this.activeSection === 'kanban') return taskList;
    if (this.userRole === 'ADMIN') return taskList;
    if (this.userRole === 'PROJECT_MANAGER') {
      const projectIds = this.projects.map(project => project.id);
      return taskList.filter(task => projectIds.includes(task.project?.id ?? -1));
    }
    return taskList.filter(task => {
      const assignedId = task.assignedUser?.id;
      return assignedId === this.currentUser?.id;
    });
  }

  loadDashboardTasks(): void {
    this.http.get<DashboardTask[]>(`${this.API_URL}/tasks/all`).subscribe({
      next: data => {
        this.dashboardTasks = this.filterTasksByRole(data || []);
        this.isLoading = false;
      },
      error: error => {
        console.error('Dashboard task loading error:', error);
        this.dashboardTasks = [];
        this.isLoading = false;
      }
    });
  }

        loadSprints(): void {
    this.http.get<DashboardSprint[]>(`${this.API_URL}/sprints`).subscribe({
      next: (data) => {
        this.sprints = data || [];
        this.cdr.detectChanges(); // Force UI update
      },
      error: (err) => console.error('Sprint loading error', err)
    });
  }

  // ADD THIS NEW METHOD
  loadSystemEvents(): void {
    this.http.get<SystemEvent[]>(`${this.API_URL}/events`).subscribe({
      next: (data) => this.systemEvents = data || [],
      error: (err) => console.error('Error loading events', err)
    });
  }

  createSprint(): void {
    if (!this.newSprint.name.trim() || !this.newSprint.startDate || !this.newSprint.endDate) {
      this.showError('Enter sprint name, start date, and end date.');
      return;
    }
    this.http.post<DashboardSprint>(`${this.API_URL}/sprints`, this.newSprint).subscribe({
      next: () => {
        this.showSuccess('Sprint created!');
        this.newSprint = { name: '', goal: '', startDate: '', endDate: '', status: 'PLANNED' };
        this.loadSprints();
      },
      error: () => this.showError('Failed to create sprint')
    });
  }

  loadUsers(): void {
    this.http.get<DashboardUser[]>(`${this.API_URL}/auth/users`).subscribe({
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

  loadPendingUsers(): void {
    if (this.userRole !== 'ADMIN') return;
    this.http.get<DashboardUser[]>(`${this.API_URL}/auth/pending`).subscribe({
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

    loadAuditLogs(): void {
    const headers = new HttpHeaders().set('X-User-Role', this.userRole);
    this.http.get<AuditLog[]>(`${this.API_URL}/auth/audit-logs`, { headers }).subscribe({
      next: data => this.auditLogs = data || [],
      error: error => {
        console.error('Audit logs error:', error);
        this.auditLogs = [];
      }
    });
  }

      approveUser(userId: number): void {
    if (this.userRole !== 'ADMIN' || this.actionInProgress) return;
    this.actionInProgress = true;
    const headers = new HttpHeaders().set('X-User-Role', this.userRole);
    this.http.post(`${this.API_URL}/auth/approve/${userId}`, {}, { headers, responseType: 'text' }).subscribe({
      next: () => {
        this.actionInProgress = false;
        this.showSuccess('User approved successfully!');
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

  createProject(): void {
    if (!this.canCreateProject()) {
      this.showError('You do not have permission to create projects.');
      return;
    }
    if (!this.newProject.projectName.trim() || !this.newProject.description.trim()) {
      this.showError('Enter project name and description.');
      return;
    }
    if (!this.currentUser || this.actionInProgress) return;

    const managerId = this.userRole === 'ADMIN' ? this.selectedManagerId : this.currentUser.id;
    if (!managerId) {
      this.showError('Please select a Project Manager.');
      return;
    }

    const projectData = { ...this.newProject, manager: { id: managerId } };
    this.actionInProgress = true;

    this.http.post(`${this.API_URL}/projects`, projectData).subscribe({
      next: () => {
        this.actionInProgress = false;
        this.newProject = { projectName: '', description: '', manager: { id: this.currentUser!.id } };
        this.selectedManagerId = null;
        this.showSuccess('Project created successfully!');
        this.loadProjects();
      },
      error: error => {
        console.error('Project creation error:', error);
        this.actionInProgress = false;
        this.showError(error.error || 'Failed to create project.');
      }
    });
  }

  assignUser(): void {
    if (!this.canManageProjects()) return;
    if (this.selectedProjectId === null || this.selectedUserId === null) {
      this.showError('Select a project and a user.');
      return;
    }
    if (this.actionInProgress) return;
    this.actionInProgress = true;

    this.http.post(`${this.API_URL}/projects/${this.selectedProjectId}/assign/${this.selectedUserId}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        this.actionInProgress = false;
        this.selectedProjectId = null;
        this.selectedUserId = null;
        this.showSuccess('Team member assigned successfully!');
        this.loadProjects();
      },
      error: error => {
        console.error('Assignment error:', error);
        this.actionInProgress = false;
        this.showError('Failed to assign team member.');
      }
    });
  }

  // NEW: Delete Project (Admin)
    deleteProject(projectId: number): void {
    if (this.userRole !== 'ADMIN') return;
    if (!confirm('Are you sure you want to delete this project? All tasks inside will be lost.')) return;

    const headers = new HttpHeaders().set('X-User-Role', this.userRole);

    this.http.delete(`${this.API_URL}/projects/${projectId}`, { headers, responseType: 'text' }).subscribe({
      next: () => {
        this.showSuccess('Project deleted successfully');
        this.loadProjects();
      },
      error: (err) => this.showError('Failed to delete project')
    });
  }

  // NEW: View Team Members (Admin)
  
viewProjectMembers(projectId: number): void {
  this.viewingProjectMembers = true;
  this.selectedProjectMembers = [];

  console.log('Loading members for Project ID:', projectId);

  this.http.get<DashboardUser[]>(
    `${this.API_URL}/projects/${projectId}/members`
  ).subscribe({
    next: (data) => {
      console.log('Members received from backend:', data);

      this.selectedProjectMembers = data || [];

      this.cdr.detectChanges();
    },
    error: (err) => {
      console.error('Failed to load project members:', err);
      this.viewingProjectMembers = false;
      this.showError('Failed to load project members.');
      this.cdr.detectChanges();
    }
  });
}

// ADD THIS NEW METHOD
viewManagerTeam(): void {
  this.viewingProjectMembers = true;
  this.selectedProjectMembers = [];

  // If the manager has projects, get the members of the first project
  if (this.projects.length > 0) {
    const projectId = this.projects[0].id;
    this.http.get<DashboardUser[]>(`${this.API_URL}/projects/${projectId}/members`).subscribe({
      next: (data) => {
        this.selectedProjectMembers = data || [];
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load project members:', err);
        this.viewingProjectMembers = false;
        this.showError('Failed to load project members.');
        this.cdr.detectChanges();
      }
    });
  } else {
    this.showError('You have no projects.');
    this.viewingProjectMembers = false;
  }
}


  // NEW: Close Team Modal
    closeProjectMembers(): void {
    this.viewingProjectMembers = false;
    this.selectedProjectMembers = [];
  }

  onTeamProjectChange(projectId: string): void {
    if (!projectId) {
      this.selectedProjectForTeam = null;
      this.projectTeamMembers = [];
      return;
    }
    const id = Number(projectId);
    this.selectedProjectForTeam = id;
    this.isLoadingTeam = true;

    this.http.get<DashboardUser[]>(`${this.API_URL}/projects/${id}/members`).subscribe({
      next: (data) => {
        this.projectTeamMembers = data || [];
        this.isLoadingTeam = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load project team:', err);
        this.projectTeamMembers = [];
        this.isLoadingTeam = false;
        this.showError('Failed to load team members.');
        this.cdr.detectChanges();
      }
    });
  }

  // NEW: Delete Task (Admin)
    deleteTask(taskId: number): void {
    if (this.userRole !== 'ADMIN') return;
    if (!confirm('Are you sure you want to delete this task?')) return;

    const headers = new HttpHeaders().set('X-User-Role', this.userRole);

    this.http.delete(`${this.API_URL}/tasks/${taskId}`, { headers, responseType: 'text' }).subscribe({
      next: () => {
        this.showSuccess('Task deleted successfully');
        if (this.selectedProjectForTasks !== null) {
          this.loadTasks(this.selectedProjectForTasks);
        }
        this.loadDashboardTasks();
      },
      error: (err) => this.showError('Failed to delete task')
    });
  }

 onTaskProjectChange(value: string): void {
  if (!value) {
    this.selectedProjectForTasks = null;
    this.lastSelectedProjectForTasks = null;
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
    openProjectTasks(projectId: number): void {
  this.activeSection = 'tasks';
  this.loadTasks(projectId);
}

  
loadTasks(projectId: number): void {
  this.isLoadingTasks = true;
  this.selectedProjectForTasks = projectId;
  this.lastSelectedProjectForTasks = projectId;

  this.http.get<DashboardTask[]>(
    `${this.API_URL}/tasks/project/${projectId}`
  ).subscribe({
    next: data => {

      let filteredTasks = data || [];

      // Normalize task status
      filteredTasks = filteredTasks.map(task => {
        let cleanStatus = (task.status || '')
          .trim()
          .toUpperCase()
          .replace(/[\s-]+/g, '_');

        return { ...task, status: cleanStatus };
      });

            // Filter tasks assigned to the logged-in user — but NOT on the Kanban page
      if (
        this.activeSection !== 'kanban' &&
        this.userRole !== 'ADMIN' &&
        this.userRole !== 'PROJECT_MANAGER'
      ) {
        const currentId = Number(this.currentUser?.id);

        filteredTasks = filteredTasks.filter(
          task => Number(task.assignedUser?.id) === currentId
        );
      }

      // Keep tasks belonging to the selected project
      this.tasks = filteredTasks.filter(
        task => Number(task.project?.id) === projectId
      );

      this.isLoadingTasks = false;

      console.log('Logged-in role:', this.userRole);
      console.log('Logged-in user ID:', this.currentUser?.id);
      console.log('Loaded tasks:', this.tasks);
      console.log('Loading state:', this.isLoadingTasks);

      // Refresh Angular view
      this.cdr.detectChanges();
    },

    error: error => {
      this.isLoadingTasks = false;
      this.tasks = [];

      console.error('Task loading error:', error);

      this.showError('Unable to load project tasks.');

      this.cdr.detectChanges();
    }
  });
}


  createTask(): void {
    if (!this.canManageTasks()) return;
    if (this.selectedProjectForTasks === null || !this.newTask.title.trim() || !this.newTask.assignedUser.id) {
      this.showError('Select a project, task title and team member.');
      return;
    }
    if (this.actionInProgress) return;

    this.newTask.project.id = this.selectedProjectForTasks;
    this.actionInProgress = true;

    this.http.post(`${this.API_URL}/tasks`, this.newTask).subscribe({
      next: () => {
        this.actionInProgress = false;
        const projectId = this.selectedProjectForTasks!;
        this.newTask = { title: '', description: '', priority: 'MEDIUM', dueDate: '', storyPoints: 0, project: { id: 0 }, assignedUser: { id: 0 }, sprint: { id: 0 } };
                this.showSuccess('Task created successfully!');
        this.kanbanEventMessage =
          'Kafka: Task event published | Assignee notified';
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

  updateTaskStatus(taskId: number, newStatus: string): void {
    if (!this.canUpdateTasks() || this.actionInProgress) return;
    this.actionInProgress = true;

    this.http.put(`${this.API_URL}/tasks/${taskId}/status/${newStatus}`, {}, { responseType: 'text' }).subscribe({
      next: () => {
        this.actionInProgress = false;
                this.showSuccess('Task status updated successfully!');
        this.kanbanEventMessage =
          'Kafka: Task event published | Assignee notified';
        this.loadDashboardTasks();
        if (this.selectedProjectForTasks !== null) {
          this.loadTasks(this.selectedProjectForTasks);
        }
      },
      error: error => {
        console.error('Task status update error:', error);
        this.actionInProgress = false;
        this.showError('Unable to update task status.');
      }
    });
  }

      // --- Kanban summary panel getters ---
  get selectedSprint(): DashboardSprint | null {
    if (this.selectedSprintForSummary == null) return null;
    return this.sprints.find(s => s.id === this.selectedSprintForSummary) || null;
  }

  get sprintDaysLeft(): number {
    const s = this.selectedSprint;
    if (!s?.endDate) return 0;
    const diff = new Date(s.endDate).getTime() - Date.now();
    return Math.max(0, Math.ceil(diff / (1000 * 60 * 60 * 24)));
  }

    get sprintTasks(): DashboardTask[] {
    const source = this.tasks.length > 0 ? this.tasks : this.dashboardTasks;
    if (this.selectedSprintForSummary == null) return source;
    return source.filter(t => t.sprint?.id === this.selectedSprintForSummary);
  }

  get sprintTaskCounts() {
    const normalize = (st?: string) =>
      (st || '').toUpperCase().replace(/[\s-]+/g, '_');
    const list = this.sprintTasks;
    return {
      todo: list.filter(t => normalize(t.status) === 'TODO').length,
      inProgress: list.filter(t => {
        const s = normalize(t.status);
        return s === 'IN_PROGRESS' || s === 'INPROGRESS' || s === 'ACTIVE';
      }).length,
      done: list.filter(t => normalize(t.status) === 'COMPLETED').length,
      total: list.length
    };
  }

  get sprintPoints() {
    const list = this.sprintTasks;
    const done = list
      .filter(t => (t.status || '').toUpperCase().includes('COMPLETED'))
      .reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    const total = list.reduce((sum, t) => sum + (t.storyPoints || 0), 0);
    return { done, total };
  }

  get sprintVelocity(): number {
    // simple velocity = completed story points in this sprint
    return this.sprintPoints.done;
  }

  get sprintBurndownPercent(): number {
    const { done, total } = this.sprintPoints;
    if (total === 0) return 0;
    return Math.round((done * 100) / total);
  }

  get sprintOnTrack(): boolean {
    // On track if percent >= 50 when days left <= half of sprint, else true
    return this.sprintBurndownPercent >= 40;
  }

  // --- Kanban summary panel getters ends ---

  get taskStats() {
    const normalize = (status?: string) => (status || '').toUpperCase().replace(/[\s-]+/g, '_');
    return {
      todo: this.dashboardTasks.filter(task => normalize(task.status) === 'TODO').length,
      inProgress: this.dashboardTasks.filter(task => {
        const s = normalize(task.status);
        return s === 'IN_PROGRESS' || s === 'INPROGRESS' || s === 'ACTIVE';
      }).length,
      completed: this.dashboardTasks.filter(task => normalize(task.status) === 'COMPLETED').length
    };
  }

  get roleCounts() {
    const roles = ['ADMIN', 'DEVELOPER', 'TESTER', 'DEVOPS', 'PROJECT_MANAGER'];
    return roles.map(role => ({
      name: role,
      count: this.users.filter(user => user.role?.trim().toUpperCase() === role).length
    }));
  }

  getRolePercentage(count: number): number {
    return this.totalUsers > 0 ? count / this.totalUsers * 100 : 0;
  }

  getInitials(name?: string): string {
    if (!name) return 'U';
    return name.trim().split(/\s+/).slice(0, 2).map(part => part.charAt(0).toUpperCase()).join('');
  }

  showSuccess(message: string): void {
    this.successMessage = message;
    this.errorMessage = '';
  }

  showError(message: string): void {
    this.errorMessage = message;
    this.successMessage = '';
  }

  hasTasksWithStatus(status: string): boolean {
    return this.tasks.some(t => (t.status || '').toUpperCase() === status.toUpperCase());
  }

   logout(): void {
    localStorage.removeItem('currentUser');
    this.router.navigate(['/login']); // <--- ADD BRACKETS
  }
}