import { Component, OnInit } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, HttpClientModule, FormsModule],
  templateUrl: './profile.html',
  styleUrls: ['./profile.css']
})
export class ProfileComponent implements OnInit {
  currentUser: any = {};
  newPassword = '';
  confirmPassword = '';
  message = '';

  constructor(private http: HttpClient) {}

  ngOnInit() {
    const userStr = localStorage.getItem('currentUser');
    if (userStr) {
      this.currentUser = JSON.parse(userStr);
    }
  }

  updateProfile() {
    this.http.put(`http://localhost:8080/api/auth/update-profile/${this.currentUser.id}`, this.currentUser, { responseType: 'text' }).subscribe({
      next: () => {
        localStorage.setItem('currentUser', JSON.stringify(this.currentUser));
        this.message = 'Profile updated successfully!';
      },
      error: (err) => {
        console.error(err);
        this.message = 'Failed to update profile.';
      }
    });
  }

  changePassword() {
    if (this.newPassword !== this.confirmPassword) {
      this.message = 'Passwords do not match.';
      return;
    }
    const body = { passwordHash: this.newPassword };
    this.http.put(`http://localhost:8080/api/auth/change-password/${this.currentUser.id}`, body, { responseType: 'text' }).subscribe({
      next: () => {
        this.message = 'Password changed successfully!';
        this.newPassword = '';
        this.confirmPassword = '';
      },
      error: (err) => {
        console.error(err);
        this.message = 'Failed to change password.';
      }
    });
  }
}