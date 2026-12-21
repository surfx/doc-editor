import { Component } from '@angular/core';
import { DocumentEditor } from './document-editor/document-editor';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [DocumentEditor],
  template: '<app-document-editor />'
})
export class AppComponent {

}
