import { Injectable, RendererFactory2, Renderer2, Inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private renderer: Renderer2;
  private isDark = true;

  constructor(rendererFactory: RendererFactory2, @Inject(DOCUMENT) private document: Document) {
    this.renderer = rendererFactory.createRenderer(null, null);
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'light') {
      this.setLightMode();
    }
  }

  toggleTheme() {
    this.isDark = !this.isDark;
    if (this.isDark) {
      this.setDarkMode();
    } else {
      this.setLightMode();
    }
  }

  setLightMode() {
    this.isDark = false;
    this.document.body.classList.add('light-mode');
    localStorage.setItem('theme', 'light');
  }

  setDarkMode() {
    this.isDark = true;
    this.document.body.classList.remove('light-mode');
    localStorage.setItem('theme', 'dark');
  }
}