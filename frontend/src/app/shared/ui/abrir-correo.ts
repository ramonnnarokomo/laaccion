import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal } from '@angular/core';
import { CONTACT_EMAIL } from '../../core/seo/site-data';
import { enlacesCorreo } from '../../core/util/correo';

/**
 * «¿Con qué correo escribes?»: Gmail, Outlook, el programa del ordenador o copiar la dirección. Un enlace mailto a secas
 * no hace nada si el ordenador no tiene un programa de correo, que es lo normal entre quien usa Gmail en el navegador.
 * En el móvil basta con la aplicación de correo: las páginas de Gmail y Outlook no rellenan allí el mensaje.
 */
@Component({
  selector: 'app-abrir-correo',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: `
    :host {
      display: block;
    }
    ul {
      display: flex;
      flex-wrap: wrap;
      gap: 10px;
      margin: 0;
      padding: 0;
      list-style: none;
    }
    .btn {
      background: var(--paper);
    }
    .en-movil {
      display: none;
    }
    @media (pointer: coarse) {
      .en-ordenador {
        display: none;
      }
      .en-movil {
        display: inline;
      }
      li,
      .btn {
        width: 100%;
      }
    }
  `,
  template: `
    <ul aria-label="Formas de escribirnos">
      <li class="en-ordenador">
        <a class="btn" [href]="enlaces().gmail" target="_blank" rel="noopener noreferrer">Gmail<span class="visually-hidden">, en otra pestaña</span></a>
      </li>
      <li class="en-ordenador">
        <a class="btn" [href]="enlaces().outlook" target="_blank" rel="noopener noreferrer">Outlook<span class="visually-hidden">, en otra pestaña</span></a>
      </li>
      <li>
        <a class="btn" [href]="enlaces().programa"><span class="en-ordenador">Programa de correo</span><span class="en-movil">Abrir mi correo</span></a>
      </li>
      <li>
        <button class="btn" type="button" (click)="copia()">{{ copiada() ? 'Copiada' : 'Copiar la dirección' }}</button>
      </li>
    </ul>
    <span class="visually-hidden" role="status">{{ copiada() ? 'Dirección copiada: ' + correo : '' }}</span>
  `,
})
export class AbrirCorreo {
  readonly asunto = input('');
  readonly cuerpo = input('');

  protected readonly correo = CONTACT_EMAIL;
  protected readonly enlaces = computed(() => enlacesCorreo({ asunto: this.asunto(), cuerpo: this.cuerpo() }));
  protected readonly copiada = signal(false);
  private espera: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.espera));
  }

  protected async copia(): Promise<void> {
    try {
      await navigator.clipboard.writeText(CONTACT_EMAIL);
    } catch {
      return; // sin permiso para copiar: la dirección está escrita al lado
    }
    this.copiada.set(true);
    clearTimeout(this.espera);
    this.espera = setTimeout(() => this.copiada.set(false), 2500);
  }
}
