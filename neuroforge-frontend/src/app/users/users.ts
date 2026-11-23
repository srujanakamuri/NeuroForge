
import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-users',
  standalone: true,
  imports: [CommonModule, HttpClientModule, FormsModule],
  templateUrl: './users.html',
  styleUrls: ['./users.css']
})
export class UsersComponent implements OnInit {

  pendingUsers: any[] = [];

  // Search functionality
  searchTerm: string = '';

  constructor(
    private http: HttpClient,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit() {
    console.log("UsersComponent initialized!");
    this.loadPendingUsers();
  }

  // Filter users based on search
  get filteredUsers(): any[] {
    const term = this.searchTerm.toLowerCase().trim();

    return this.pendingUsers.filter(user =>
      Object.values(user).some(value =>
        String(value ?? '').toLowerCase().includes(term)
      )
    );
  }

  // Load pending users from backend
  loadPendingUsers() {
    console.log("Fetching pending users...");

    this.http.get<any[]>(
      'http://localhost:8080/api/auth/pending'
    ).subscribe({
      next: (data) => {
        console.log("DATA RECEIVED FROM BACKEND:", data);

        this.pendingUsers = data;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error("ERROR:", err);
      }
    });
  }

  // Approve user
  approveUser(userId: number) {
    this.http.post(
      `http://localhost:8080/api/auth/approve/${userId}`,
      {},
      { responseType: 'text' }
    ).subscribe({
      next: () => {
        alert('User approved successfully!');
        this.loadPendingUsers();
      },
      error: (err) => {
        console.error(err);
        alert('Failed to approve user.');
      }
    });
  }

  // Toggle status locally
  toggleStatus(userId: number) {
    const user = this.pendingUsers.find(
      u => u.id === userId
    );

    if (user) {
      user.status =
        user.status === 'Active' ? 'Inactive' : 'Active';
    }
  }
}
