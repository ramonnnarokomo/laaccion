import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { AdminService } from '../../../core/api/admin.service';
import { AiAssistRequest, AiAssistResponse } from '../../../core/api/models';
import { AiAssist } from './ai-assist';

describe('asistente de redacción', () => {
  let fixture: ComponentFixture<AiAssist>;
  let host: HTMLElement;
  let reply: Subject<AiAssistResponse>;
  let requests: AiAssistRequest[];
  let closed: number;
  let applied: string[];

  beforeEach(async () => {
    requests = [];
    closed = 0;
    applied = [];
    reply = new Subject<AiAssistResponse>();
    TestBed.configureTestingModule({
      imports: [AiAssist],
      providers: [
        {
          provide: AdminService,
          useValue: {
            aiAssist: (r: AiAssistRequest) => {
              requests.push(r);
              return reply;
            },
          },
        },
      ],
    });
    fixture = TestBed.createComponent(AiAssist);
    host = fixture.nativeElement as HTMLElement;
    document.body.appendChild(host);
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.componentInstance.applied.subscribe((t) => applied.push(t));
    fixture.componentRef.setInput('text', '<p>Texto original</p>');
    fixture.componentRef.setInput('field', 'BODY');
    await fixture.whenStable();
  });

  afterEach(() => host.remove());

  const q = (sel: string) => host.querySelector<HTMLElement>(sel);
  const button = (label: string) =>
    [...host.querySelectorAll<HTMLButtonElement>('button')].find((b) => b.textContent?.includes(label))!;
  const outside = () => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));

  async function startRewrite(): Promise<void> {
    button('Proponer una versión mejorada').click();
    await fixture.whenStable();
  }

  it('al pinchar fuera mientras piensa se minimiza con el spinner y no cancela la petición', async () => {
    await startRewrite();
    expect(requests).toHaveLength(1);
    outside();
    await fixture.whenStable();

    expect(q('.ai-modal')).toBeNull();
    expect(q('.modal-backdrop')).toBeNull();
    expect(q('.ai-dock .ai-spinner')).not.toBeNull();
    expect(q('.ai-dock')!.textContent).toContain('La IA está pensando');
    expect(reply.observed).toBe(true);
    expect(closed).toBe(0);

    reply.next({ result: '<p>Texto mejorado</p>', format: 'html' });
    await fixture.whenStable();
    expect(q('.ai-dock')!.classList).toContain('ai-dock--ready');
    expect(q('.ai-dock')!.textContent).toContain('Propuesta lista');

    q('.ai-dock__open')!.click();
    await fixture.whenStable();
    expect(q('.ai-dock')).toBeNull();
    expect(q('.ai-proposal')!.textContent).toContain('Texto mejorado');
  });

  it('mientras piensa, el fondo deja pasar los clics', async () => {
    await startRewrite();
    expect(q('.modal-backdrop')!.classList).toContain('modal-backdrop--passive');
  });

  it('un clic dentro del diálogo no lo minimiza', async () => {
    await startRewrite();
    q('.ai-loading')!.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    await fixture.whenStable();
    expect(q('.ai-modal')).not.toBeNull();
  });

  it('sin nada en marcha, pinchar fuera lo cierra como siempre', async () => {
    outside();
    await fixture.whenStable();
    expect(q('.ai-dock')).toBeNull();
    q('.modal-backdrop')!.click();
    expect(closed).toBe(1);
  });

  it('la ✕ de la pastilla cancela la petición y cierra', async () => {
    await startRewrite();
    outside();
    await fixture.whenStable();
    q('.ai-dock__close')!.click();
    expect(reply.observed).toBe(false);
    expect(closed).toBe(1);
  });

  it('Escape mientras piensa minimiza en vez de cerrar', async () => {
    await startRewrite();
    q('.ai-modal')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await fixture.whenStable();
    expect(q('.ai-dock')).not.toBeNull();
    expect(closed).toBe(0);
  });

  it('avisa si el texto cambió mientras la IA trabajaba', async () => {
    await startRewrite();
    fixture.componentRef.setInput('text', '<p>Texto original con cambios</p>');
    reply.next({ result: '<p>Texto mejorado</p>', format: 'html' });
    await fixture.whenStable();
    expect(q('.ai-warning')!.textContent).toContain('perderás esos cambios');

    button('Aplicar').click();
    expect(applied).toEqual(['<p>Texto mejorado</p>']);
  });

  it('sin cambios en el texto no hay aviso', async () => {
    await startRewrite();
    reply.next({ result: '<p>Texto mejorado</p>', format: 'html' });
    await fixture.whenStable();
    expect(q('.ai-warning')).toBeNull();
  });
});
