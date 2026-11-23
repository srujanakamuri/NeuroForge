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
  if (!this.email || !this.password || !this.role) {
    alert('Please fill in all fields.');
    return;
  }

  const loginData = {
    email: this.email,
    passwordHash: this.password
  };

  this.http.post('http://localhost:8080/api/auth/login', loginData).subscribe({
    next: (response: any) => {

      const actualRole = String(response.role || '').toUpperCase();

      if (actualRole !== this.role) {
        alert('Selected role does not match your account role.');
        return;
      }

      alert(`Login Successful! Welcome, ${response.name}`);

      localStorage.setItem('currentUser', JSON.stringify(response));
      this.router.navigate(['/dashboard']);
    },

    error: (error) => {
      console.error(error);

      if (error.status === 403) {
        alert('Your account is pending Admin approval. Please wait.');
      } else {
        alert('Login Failed: Invalid email or password.');
      }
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