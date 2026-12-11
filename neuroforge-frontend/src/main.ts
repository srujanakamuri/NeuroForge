import '@angular/compiler';
import 'zone.js';  // <--- MUST BE THE VERY FIRST LINE
import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));  