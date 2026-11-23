import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'filterStatus',
  standalone: true
})
export class FilterStatusPipe implements PipeTransform {
  transform(tasks: any[], status: string): any[] {
    if (!tasks || !status) return tasks;
    return tasks.filter(task => task.status === status);
  }
}