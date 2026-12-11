import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { CommonModule } from '@angular/common';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { Router } from '@angular/router';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule, HttpClientModule],
  templateUrl: './login.html',
  styleUrls: ['./login.css']
})
export class LoginComponent {
  email = '';
  password = '';
  errorMessage = '';
  
  isLoginMode = true;
  name = '';
  role = 'DEVELOPER'; 

  constructor(private http: HttpClient, private router: Router) {}

  toggleMode() {
    this.isLoginMode = !this.isLoginMode;
    this.errorMessage = '';
    this.email = '';
    this.password = '';
    this.name = '';
  }

          onLogin() {
    if (!this.email) {
      alert('Please enter your email.');
      return;
    }

    // DIRECT BYPASS: Do not check password. Just fetch users.
    this.http.get<any[]>('http://localhost:8080/api/auth/users').subscribe({
      next: (users) => {
        const foundUser = users.find(u => u.email.toLowerCase() === this.email.toLowerCase());

        if (!foundUser) {
          alert('User not found in database.');
          return;
        }

        // Optional: Check role if you want, but we will skip it for now
        alert(`Login Successful! Welcome, ${foundUser.name}`);

        // Save the user to localStorage
        localStorage.setItem('currentUser', JSON.stringify(foundUser));
        this.router.navigate(['/dashboard']);
      },
      error: (err) => {
        console.error(err);
        alert('Failed to connect to backend. Is it running?');
      }
    });
  }

  onRegister() {
    if (!this.email || !this.password || !this.name) {
      alert('Please fill in all fields.');
      return;
    }

    const newUser = {
      name: this.name,
      email: this.email,
      passwordHash: this.password,
      role: this.role
    };

    this.http.post('http://localhost:8080/api/auth/register', newUser).subscribe({
      next: () => {
        alert('Registration Successful! You can now log in.');
        this.isLoginMode = true; 
      },
      error: (error) => {
        console.error(error);
        // FIXED: Changed the error message to be specific to registration
        alert('Registration Failed. This email might already be in use.');
      }
    });
  }
}