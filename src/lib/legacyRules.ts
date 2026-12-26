// Rules for books made before they could declare their own (`rules`): the
// starship assembly and the item grades the app used to have built in. Written
// in the book format, so nothing else has to know about them.
import type { Book } from '@/types/book'
import type { BookRules, BuildDef, GradeRules } from '@/types/rules'

const t = (pt: string, en: string) => ({ 'pt-BR': pt, en })

const SHIP: BuildDef = {
  id: 'ship',
  name: t('Naves', 'Ships'),
  base: { name: t('Casco', 'Hull'), match: { prefix: 'ship-hull' } },
  ready: { match: { prefix: 'ship' } },
  scale: [
    { id: 'minusculo', name: t('Minúsculo', 'Tiny'), base: 'ship-hull:sw-tiny' },
    { id: 'pequeno', name: t('Pequeno', 'Small'), base: 'ship-hull:sw-small' },
    { id: 'medio', name: t('Médio', 'Medium'), base: 'ship-hull:sw-medium' },
    { id: 'grande', name: t('Grande', 'Large'), base: 'ship-hull:sw-large' },
    { id: 'enorme', name: t('Enorme', 'Huge'), base: 'ship-hull:sw-huge' },
    { id: 'colossal', name: t('Colossal', 'Gargantuan'), base: 'ship-hull:sw-gargantuan' },
  ],
  parts: [
    {
      id: 'weapon',
      name: t('Armas', 'Weapons'),
      match: { prefix: 'ship-weapon' },
      price: { field: 'cost', timesBase: 'costMultiplier' },
    },
    {
      id: 'system',
      name: t('Sistemas de fábrica', 'Factory systems'),
      hint: t(
        'Um sistema novo substitui o do mesmo tipo.',
        'A new system replaces the one of the same kind.',
      ),
      match: { prefix: 'ship-system' },
      oneOfTags: ['blindagem', 'escudo', 'reator', 'acoplamento', 'hiperpropulsor'],
      price: { field: 'cost', timesBase: 'costMultiplier' },
    },
    {
      id: 'mod',
      name: t('Modificações', 'Modifications'),
      match: { prefix: 'ship-mod' },
      price: { field: 'baseCost', timesBase: 'costMultiplier', timesPart: 'grade' },
    },
    {
      id: 'ammo',
      name: t('Munição', 'Ammunition'),
      match: { prefix: 'ship-ammo' },
      price: { field: 'cost', apart: true },
    },
  ],
  limits: [
    {
      id: 'points',
      name: t('Pontos de Montagem', 'Assembly Points'),
      short: t('PM', 'AP'),
      total: 'assemblyPoints',
      parts: ['mod'],
      uses: 'assemblyPoints',
      extra: [{ key: 'ship-mod:sw-equipment-room', add: 4, once: true }],
    },
    {
      id: 'hardpoints',
      name: t('Suportes de Arma', 'Hardpoints'),
      total: 'hardpoints',
      parts: ['weapon'],
      extra: [{ key: 'ship-mod:sw-hardpoint', add: 1 }],
    },
    {
      id: 'suites',
      name: t('Vagas de Suíte', 'Suites'),
      total: 'suites',
      parts: ['mod'],
      match: { tag: 'suite' },
    },
  ],
  needs: [
    { match: { prefix: 'ship-system', tag: 'hiperpropulsor' }, key: 'ship-mod:sw-hyperdrive-slot' },
  ],
  stats: ['size', 'handling', 'topSpeed', 'toughness', 'shields', 'wounds', 'crew'],
  related: [{ type: 'gear', tag: 'nave' }],
}

const GRADES: GradeRules = {
  scale: [
    { id: 'standard', name: t('Padrão', 'Standard'), value: 1, price: 500, rank: 'novice' },
    { id: 'premium', name: t('Premium', 'Premium'), value: 1, price: 1500, rank: 'novice' },
    { id: 'prototype', name: t('Protótipo', 'Prototype'), value: 2, price: 4000, rank: 'seasoned' },
    { id: 'advanced', name: t('Avançado', 'Advanced'), value: 2, price: 10000, rank: 'veteran' },
    { id: 'legendary', name: t('Lendário', 'Legendary'), value: 3, price: 25000, rank: 'heroic' },
    { id: 'artifact', name: t('Artefato', 'Artifact'), value: 3, price: 60000, rank: 'heroic' },
  ],
  discounts: [{ match: { tag: 'consumivel' }, times: 0.1 }],
  caps: { attack: 2, damage: 3, rolls: 2 },
}

export function legacyRules(book: Book): BookRules {
  return {
    ...(book.entries.some((e) => e.key.startsWith('ship-hull:')) ? { builds: [SHIP] } : {}),
    ...(book.entries.some((e) => Array.isArray(e.fields?.grades)) ? { grades: GRADES } : {}),
  }
}
