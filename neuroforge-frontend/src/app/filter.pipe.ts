import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'filterStatus',
  standalone: true,
  pure: false
})
export class FilterStatusPipe implements PipeTransform {
  transform(tasks: any[], status: string): any[] {
    if (!tasks || !status) return [];
    
    return tasks.filter(task => {
      if (!task || !task.status) return false;
      return task.status.toString().trim().toUpperCase() === status.toString().trim().toUpperCase();
    });
  }
}