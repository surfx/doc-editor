import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

@Component({
  selector: 'app-document-status',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './document-status.html',
  styleUrl: './document-status.css'
})
export class DocumentStatus {
  readonly pages = input.required<number>();
  readonly words = input.required<number>();
  readonly zoom = input.required<number>();
  readonly zoomChange = output<number>();
}
