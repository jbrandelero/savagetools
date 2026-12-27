// Rules for books made before they could declare their own (`rules`): the
// starship assembly, the item grades and the item modifications the app used to
// have built in. Written in the book format, so nothing else has to know about
// them.
import type { Book } from '@/types/book'
import type {
  BookRules,
  BuildDef,
  FittingDef,
  GradeRules,
  PowerSourceDef,
  Selector,
} from '@/types/rules'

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

const keys = (...slugs: string[]): Selector[] => slugs.map((s) => ({ key: `gear:sw-${s}` }))

const weaponMods = (id: string, pt: string, en: string, hosts: Selector[]): FittingDef => ({
  id,
  name: t(pt, en),
  part: { type: 'gear', tag: `modificacao-de-${id}` },
  hosts,
  except: [{ tag: 'explosivo' }],
  // Many named weapons have no tag for what they are.
  unsure: { type: 'weapon' },
  maxGrade: 'premium',
})

const wornMods = (id: string, pt: string, en: string, hosts: Selector[]): FittingDef => ({
  id,
  name: t(pt, en),
  part: { type: 'gear', tag: `modificacao-de-${id}` },
  hosts,
  maxGrade: 'premium',
})

const FOCUS = keys('focus-generator', 'ap-focus-generator', 'ap-focus-generator-chassis')
const WRISTPAD = keys('wristpad', 'repelling-wristpad', 'ap-wristpad', 'ap-wristpad-chassis')
const CLOTHES: Selector[] = [
  { type: 'gear', tag: 'roupa' },
  ...keys(
    'all-temperature-cloak',
    'ap-cape-of-the-orator',
    'ap-cloak-chassis',
    'ap-clothes-clandestine',
    'ap-flightsuit',
    'ap-jedi-knights-robe',
    'ap-jedi-masters-robe',
    'ap-jedi-padawans-robe',
    'ap-jensaarai-cloak',
    'ap-mantle-of-the-anomic',
    'ap-pants-chassis',
    'ap-sith-acolytes-robe',
    'ap-sith-lords-robe',
    'ap-sith-warriors-robe',
    'ap-tunic-chassis',
  ),
]

const FITTINGS: FittingDef[] = [
  weaponMods('blaster', 'Modificações de blaster', 'Blaster modifications', [
    { type: 'weapon', tag: 'blaster' },
    { type: 'weapon', tag: 'projeteis' },
    { key: 'weapon:sw-ap-blaster-chassis' },
  ]),
  weaponMods('arma-de-luz', 'Modificações de arma de luz', 'Lightweapon modifications', [
    { type: 'weapon', tag: 'sabre-de-luz' },
    { key: 'weapon:sw-ap-lightweapon-chassis' },
    { key: 'weapon:sw-ap-darksaber' },
    { key: 'weapon:sw-ap-inquisitor-saber' },
  ]),
  weaponMods('vibroarma', 'Modificações de vibroarma', 'Vibroweapon modifications', [
    { type: 'weapon', tag: 'vibroarma' },
    { key: 'weapon:sw-ap-vibroweapon-chassis' },
    ...keys('ap-handwraps', 'ap-handwraps-chassis'),
  ]),
  wornMods('armadura', 'Modificações de armadura', 'Armor modifications', [
    { type: 'armor' },
    ...keys('ap-reinforced-chassis'),
  ]),
  wornMods('roupa', 'Modificações de roupa', 'Clothing modifications', CLOTHES),
  wornMods('foco', 'Modificações de foco', 'Focus modifications', FOCUS),
  wornMods('wristpad', 'Modificações de wristpad', 'Wristpad modifications', WRISTPAD),
  {
    id: 'amplificacao',
    name: t('Amplificações', 'Augments'),
    part: { type: 'gear', tag: 'amplificacao' },
    hosts: [
      { type: 'armor' },
      { type: 'gear', tag: 'item-vestivel' },
      ...CLOTHES,
      ...FOCUS,
      ...WRISTPAD,
      ...keys('ap-reinforced-chassis'),
    ],
    maxGrade: 'premium',
    perPerson: 2,
  },
]

const SOURCES: PowerSourceDef[] = [
  { id: 'forca', name: t('Força', 'Force'), skill: 'skill:sw-usar-a-forca' },
  { id: 'tecnologia', name: t('Tecnologia', 'Tech'), skill: 'skill:sw-tecnologia' },
]

/** Books with some rules of their own may still be older than these. */
export function legacySources(book: Book): PowerSourceDef[] {
  return SOURCES.filter((s) => book.entries.some((e) => e.key === s.skill))
}

export function legacyRules(book: Book): BookRules {
  return {
    ...(book.entries.some((e) => e.key.startsWith('ship-hull:')) ? { builds: [SHIP] } : {}),
    ...(book.entries.some((e) => Array.isArray(e.fields?.grades)) ? { grades: GRADES } : {}),
    ...(book.entries.some((e) => FITTINGS.some((f) => e.tags?.includes(f.part.tag ?? '')))
      ? { fittings: FITTINGS }
      : {}),
  }
}
