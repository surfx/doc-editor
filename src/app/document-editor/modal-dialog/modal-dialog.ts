import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Moldura de modal: fundo escurecido, cartão e título; o corpo e os botões vêm por projeção de conteúdo */
@Component({
  selector: 'app-modal-dialog',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './modal-dialog.html',
  styleUrl: './modal-dialog.css'
})
export class ModalDialog {
  readonly heading = input.required<string>();
  readonly label = input<string>();
  readonly wide = input(false);
  readonly dismissed = output<void>();
}
