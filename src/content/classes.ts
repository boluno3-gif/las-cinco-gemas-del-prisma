// Diez clases (capítulo 5). La disciplina es interna hasta la revelación (S05).
export type ClassId = 'C01' | 'C02' | 'C03' | 'C04' | 'C05' | 'C06' | 'C07' | 'C08' | 'C09' | 'C10';
export const CLASS_IDS: ClassId[] = ['C01', 'C02', 'C03', 'C04', 'C05', 'C06', 'C07', 'C08', 'C09', 'C10'];

export interface ClassDefinition {
  id: ClassId;
  name: string;          // visible durante el juego
  discipline: string;    // solo desde S05
  emblem: string;        // descripción del emblema (interno)
  accent: string;        // color de acento
  revelation: string;    // texto de revelación (cap. 5)
  chose: string;         // «Has elegido …» (S05)
  sfxBase: number;       // tono base de la firma sonora
}

export const CLASSES: Record<ClassId, ClassDefinition> = {
  C01: { id: 'C01', name: 'Mago', discipline: 'Narrativa', emblem: 'Libro con bocadillo', accent: '#FFE3A3',
    revelation: 'Te atrae dar sentido a los mundos y a las decisiones de sus personajes.',
    chose: 'contar historias que se encadenan', sfxBase: 523 },
  C02: { id: 'C02', name: 'Estratega', discipline: 'Diseño de juego', emblem: 'Plano con bandera', accent: '#9BE8C0',
    revelation: 'Te interesa decidir cómo se juega y qué descubre cada persona al avanzar.',
    chose: 'decidir por dónde se avanza', sfxBase: 392 },
  C03: { id: 'C03', name: 'Hechicero', discipline: 'Programación de juegos', emblem: 'Corchetes con chispa', accent: '#4DDDE0',
    revelation: 'Te llama la atención hacer que las ideas respondan a las acciones del jugador.',
    chose: 'ordenar runas que cobran vida', sfxBase: 659 },
  C04: { id: 'C04', name: 'Ingeniero', discipline: 'Web y apps', emblem: 'Ventana con engranaje', accent: '#8FC8FF',
    revelation: 'Te atrae convertir una necesidad en una herramienta que las personas puedan usar.',
    chose: 'montar paneles que cualquiera entiende', sfxBase: 440 },
  C05: { id: 'C05', name: 'Ilusionista', discipline: 'Arte 2D', emblem: 'Pincel con estrella', accent: '#FFA8B8',
    revelation: 'Te interesa encontrar el aspecto y la personalidad visual de un mundo.',
    chose: 'devolver el color al mundo', sfxBase: 587 },
  C06: { id: 'C06', name: 'Samurái', discipline: 'Manga y anime', emblem: 'Plumilla con trazo', accent: '#FF9A86',
    revelation: 'Te gusta contar y expresar a través del dibujo de personajes.',
    chose: 'entintar rostros llenos de emoción', sfxBase: 494 },
  C07: { id: 'C07', name: 'Escultor', discipline: 'Modelado 3D', emblem: 'Cubo iluminado', accent: '#5FE0D0',
    revelation: 'Te atrae transformar una idea en formas que pueden verse desde distintos lados.',
    chose: 'dar forma a las cosas', sfxBase: 330 },
  C08: { id: 'C08', name: 'Titiritero', discipline: 'Animación', emblem: 'Tres poses', accent: '#FFF09A',
    revelation: 'Te interesa dar movimiento, intención y carácter a los personajes.',
    chose: 'dar vida al movimiento', sfxBase: 698 },
  C09: { id: 'C09', name: 'Alquimista', discipline: 'VFX y arte técnico', emblem: 'Prisma con nodos', accent: '#C9B0FF',
    revelation: 'Te atrae unir creatividad y técnica para construir efectos que responden al juego.',
    chose: 'preparar hechizos de luz', sfxBase: 784 },
  C10: { id: 'C10', name: 'Bardo', discipline: 'Marketing y comunicación', emblem: 'Megáfono con nota', accent: '#FFC79A',
    revelation: 'Te interesa conectar un proyecto con las personas que podrían disfrutarlo.',
    chose: 'convocar a la gente', sfxBase: 440 },
};
