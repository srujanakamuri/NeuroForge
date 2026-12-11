
import { Routes } from '@angular/router';

import { LandingComponent } from './landing/landing';

import { UsersComponent } from './users/users';
import { RolesComponent } from './roles/roles';
import { LoginComponent } from './login/login';
import { ProjectsComponent } from './projects/projects';
import { AuditLogsComponent } from './audit-logs/audit-logs';
import { TasksComponent } from './tasks/tasks';
import { NotificationsComponent } from './notifications/notifications';
import { ReportsComponent } from './reports/reports';
import { ProfileComponent } from './profile/profile';

export const routes: Routes = [
  { path: '', component: LandingComponent },
  { path: 'login', component: LoginComponent },
  {
  path: 'dashboard',
  loadComponent: () =>
    import('./dashboard/dashboard').then(m => m.DashboardComponent)
},
  { path: 'users', component: UsersComponent },
  { path: 'roles', component: RolesComponent },
  { path: 'audit-logs', component: AuditLogsComponent },
  { path: 'projects', component: ProjectsComponent },
  { path: 'tasks', component: TasksComponent },
  { path: 'notifications', component: NotificationsComponent },
  { path: 'reports', component: ReportsComponent },
  { path: 'profile', component: ProfileComponent },

  { path: '**', redirectTo: '' }
];
