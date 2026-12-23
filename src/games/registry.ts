// MiniGameRegistry: asocia clase, ambientación y constructor (10 × 3).
import type { ClassId } from '../content/classes';
import type { GameFactory } from './types';
import { create as mg01 } from './mg01';
import { create as mg02 } from './mg02';
import { create as mg03 } from './mg03';
import { create as mg04 } from './mg04';
import { create as mg05 } from './mg05';
import { create as mg06 } from './mg06';
import { create as mg07 } from './mg07';
import { create as mg08 } from './mg08';
import { create as mg09 } from './mg09';
import { create as mg10 } from './mg10';

export const REGISTRY: Record<ClassId, GameFactory> = {
  C01: mg01, C02: mg02, C03: mg03, C04: mg04, C05: mg05,
  C06: mg06, C07: mg07, C08: mg08, C09: mg09, C10: mg10,
};

export function validateCoverage(): string[] {
  return (Object.keys(REGISTRY) as ClassId[]).filter((c) => typeof REGISTRY[c] !== 'function').map((c) => `Sin minirreto para ${c}`);
}
