// Contrato común de los minirretos (capítulos 8 y 14: MiniGameInstance).
// Un minirreto no accede a catálogo ni puntuación: solo devuelve su calidad.
import type { ClassId } from '../content/classes';
import type { EncounterId, SkinId } from '../content/story';
import type { SfxId } from '../audio/audio';
import type { HeroLook } from '../art/sprites';

/** Área del tablero en unidades lógicas (la escena queda reducida a una franja de 160). */
export const GAME_W = 492;
export const GAME_H = 500;

export interface GameEnv {
  skin: SkinId;                 // 'a' (primer encuentro), 'b' (segundo) o 'final'
  encounterId: EncounterId;
  classId: ClassId;
  hero: HeroLook;
  reducedMotion: boolean;       // ajuste de instalación
  assistedStroke: boolean;      // trazo asistido: puntos sucesivos que el sistema une
  visualHelp: boolean;          // ayuda visual: pictogramas y ranuras numeradas
  sfx(id: SfxId): void;         // un efecto por acción
  activity(): void;             // actividad válida para la inactividad
  hint(text: string | null): void; // pista concreta de Lumi (FB07); no cuenta como ayuda
}

export interface MiniGame {
  /** Elemento raíz creado una sola vez; el host lo monta y desmonta para conservar el trabajo. */
  readonly el: HTMLElement;
  /** «Ver ejemplo»: muestra la solución fantasma sin borrar el trabajo. */
  showExample(): void;
  /** «Reiniciar pieza»: vuelve al estado inicial del reto. */
  resetPiece(): void;
  /** Función pura y determinista sobre el estado actual. 0..100. Nunca depende del tiempo. */
  quality(): number;
  /** Si el reto está completo (sello «Idea creada») o no («Idea explorada»). */
  isComplete(): boolean;
  /** Momento «mira lo que he hecho» tras «Listo». Debe poder cortarse (skip). */
  celebrate?(signal: { skipped: boolean }): Promise<void>;
  onShow?(): void;
  onHide?(): void;
  destroy(): void;
}

export type GameFactory = (env: GameEnv) => MiniGame;
