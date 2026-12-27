// Display names for entry `category` slugs, in pt-BR and en. The others get the
// name their book gives them (`categories`), or else a prettified version of the slug (hyphens → spaces, title-cased).

import type { Book } from '@/types/book'
import type { Entry, LocalizedText } from '@/types/entry'
import { resolveText } from '@/lib/localized'
import { treeOf } from '@/lib/rules'

type Pair = { 'pt-BR': string; en: string }

const CATS: Record<string, Pair> = {
  // edges
  background: { 'pt-BR': 'Antecedente', en: 'Background' },
  ancestry: { 'pt-BR': 'Ancestralidade', en: 'Ancestry' },
  combat: { 'pt-BR': 'Combate', en: 'Combat' },
  power: { 'pt-BR': 'Poder', en: 'Power' },
  professional: { 'pt-BR': 'Profissional', en: 'Professional' },
  social: { 'pt-BR': 'Social', en: 'Social' },
  weird: { 'pt-BR': 'Estranha', en: 'Weird' },
  legendary: { 'pt-BR': 'Lendária', en: 'Legendary' },
  leadership: { 'pt-BR': 'Liderança', en: 'Leadership' },
  // hindrances
  minor: { 'pt-BR': 'Menor', en: 'Minor' },
  major: { 'pt-BR': 'Maior', en: 'Major' },
  'minor/major': { 'pt-BR': 'Menor ou Maior', en: 'Minor or Major' },
  // rules buckets
  core: { 'pt-BR': 'Básica', en: 'Core' },
  situational: { 'pt-BR': 'Situacional', en: 'Situational' },
  tools: { 'pt-BR': 'Ferramentas', en: 'Tools' },
  gm: { 'pt-BR': 'Mestre', en: 'GM' },
  attribute: { 'pt-BR': 'Atributo', en: 'Attribute' },
  'derived-stat': { 'pt-BR': 'Característica Derivada', en: 'Derived Stat' },
  'character-creation': { 'pt-BR': 'Criação de Personagem', en: 'Character Creation' },
  arcane: { 'pt-BR': 'Arcano', en: 'Arcane' },
  'arcane-background': { 'pt-BR': 'Antecedente Arcano', en: 'Arcane Background' },
  powers: { 'pt-BR': 'Poderes', en: 'Powers' },
  modifier: { 'pt-BR': 'Modificador', en: 'Modifier' },
  'monster-ability': { 'pt-BR': 'Habilidade de Criatura', en: 'Monster Ability' },
  'monster-variant': { 'pt-BR': 'Variante de Criatura', en: 'Monster Variant' },
  'ancestry-ability': { 'pt-BR': 'Habilidade Racial', en: 'Racial Ability' },
  'ancestry-rules': { 'pt-BR': 'Regras de Ancestralidade', en: 'Ancestry Rules' },
  'culture-package': { 'pt-BR': 'Pacote Cultural', en: 'Culture Package' },
  'monstrous-hero': { 'pt-BR': 'Herói Monstruoso', en: 'Monstrous Hero' },
  archetype: { 'pt-BR': 'Arquétipo', en: 'Archetype' },
  setting: { 'pt-BR': 'Ambientação', en: 'Setting' },
  sanity: { 'pt-BR': 'Sanidade', en: 'Sanity' },
  hazard: { 'pt-BR': 'Perigo', en: 'Hazard' },
  material: { 'pt-BR': 'Material', en: 'Material' },
  // styles
  'fantasy-style': { 'pt-BR': 'Estilo de Fantasia', en: 'Fantasy Style' },
  'horror-style': { 'pt-BR': 'Estilo de Horror', en: 'Horror Style' },
  'scifi-style': { 'pt-BR': 'Estilo de Ficção Científica', en: 'Sci-Fi Style' },
  'supers-style': { 'pt-BR': 'Estilo de Supers', en: 'Supers Style' },
  // bases
  hideout: { 'pt-BR': 'Refúgio', en: 'Hideout' },
  stronghold: { 'pt-BR': 'Fortaleza', en: 'Stronghold' },
  headquarters: { 'pt-BR': 'Quartel-General', en: 'Headquarters' },
  outpost: { 'pt-BR': 'Posto Avançado', en: 'Outpost' },
  // items
  treasure: { 'pt-BR': 'Tesouro', en: 'Treasure' },
  'magic-item': { 'pt-BR': 'Item Mágico', en: 'Magic Item' },
  'arcane-item': { 'pt-BR': 'Item Arcano', en: 'Arcane Item' },
  'arcane-item-rules': { 'pt-BR': 'Regras de Item Arcano', en: 'Arcane Item Rules' },
  'alchemical-item': { 'pt-BR': 'Item Alquímico', en: 'Alchemical Item' },
  'power-item': { 'pt-BR': 'Item de Poder', en: 'Power Item' },
  'power-item-rules': { 'pt-BR': 'Regras de Item de Poder', en: 'Power Item Rules' },
  cyberware: { 'pt-BR': 'Ciberequipamento', en: 'Cyberware' },
  'cyberware-rules': { 'pt-BR': 'Regras de Ciberequipamento', en: 'Cyberware Rules' },
  'gear-rules': { 'pt-BR': 'Regras de Equipamento', en: 'Gear Rules' },
  ammunition: { 'pt-BR': 'Munição', en: 'Ammunition' },
  adventuring: { 'pt-BR': 'Aventura', en: 'Adventuring' },
  clothing: { 'pt-BR': 'Vestuário', en: 'Clothing' },
  'firearm-accessories': { 'pt-BR': 'Acessórios de Arma', en: 'Firearm Accessories' },
  electronics: { 'pt-BR': 'Eletrônicos', en: 'Electronics' },
  defense: { 'pt-BR': 'Defesa', en: 'Defense' },
  food: { 'pt-BR': 'Comida', en: 'Food' },
  // armor / weapon / vehicle
  medieval: { 'pt-BR': 'Medieval', en: 'Medieval' },
  modern: { 'pt-BR': 'Moderna', en: 'Modern' },
  futuristic: { 'pt-BR': 'Futurista', en: 'Futuristic' },
  shield: { 'pt-BR': 'Escudo', en: 'Shield' },
  energy: { 'pt-BR': 'Energia', en: 'Energy' },
  melee: { 'pt-BR': 'Corpo a Corpo', en: 'Melee' },
  ranged: { 'pt-BR': 'À Distância', en: 'Ranged' },
  firearm: { 'pt-BR': 'Arma de Fogo', en: 'Firearm' },
  special: { 'pt-BR': 'Especial', en: 'Special' },
  ground: { 'pt-BR': 'Terrestre', en: 'Ground' },
  air: { 'pt-BR': 'Aéreo', en: 'Air' },
  watercraft: { 'pt-BR': 'Embarcação', en: 'Watercraft' },
  spaceship: { 'pt-BR': 'Espaçonave', en: 'Spaceship' },
  mecha: { 'pt-BR': 'Mecha', en: 'Mecha' },
  walker: { 'pt-BR': 'Andador', en: 'Walker' },
  'power-armor': { 'pt-BR': 'Armadura Energizada', en: 'Power Armor' },
  // groups any book can use: see "Categories" in the README
  wearables: { 'pt-BR': 'Itens Vestíveis', en: 'Wearables' },
  medical: { 'pt-BR': 'Medicina', en: 'Medical' },
  consumables: { 'pt-BR': 'Consumíveis', en: 'Consumables' },
  'weapon-mods': { 'pt-BR': 'Modificações de Arma', en: 'Weapon Mods' },
  'armor-mods': { 'pt-BR': 'Modificações de Armadura', en: 'Armor Mods' },
  'device-mods': { 'pt-BR': 'Modificações de Aparelho', en: 'Device Mods' },
  augments: { 'pt-BR': 'Amplificações', en: 'Augments' },
  vehicles: { 'pt-BR': 'Veículos', en: 'Vehicles' },
  'vehicle-parts': { 'pt-BR': 'Peças de Veículo', en: 'Vehicle Parts' },
  ships: { 'pt-BR': 'Naves', en: 'Ships' },
  'ship-parts': { 'pt-BR': 'Peças de Nave', en: 'Ship Parts' },
  'robot-parts': { 'pt-BR': 'Peças de Robô', en: 'Robot Parts' },
  utility: { 'pt-BR': 'Utilidades', en: 'Utility' },
  containers: { 'pt-BR': 'Recipientes', en: 'Containers' },
  games: { 'pt-BR': 'Jogos', en: 'Games' },
  instruments: { 'pt-BR': 'Instrumentos Musicais', en: 'Musical Instruments' },
  valuables: { 'pt-BR': 'Objetos Especiais', en: 'Special Objects' },
  kits: { 'pt-BR': 'Kits', en: 'Kits' },
  'tool-sets': { 'pt-BR': 'Ferramentas de Ofício', en: 'Trade Tools' },
  camping: { 'pt-BR': 'Acampamento', en: 'Camping' },
  treatment: { 'pt-BR': 'Tratamento', en: 'Treatment' },
  prosthetics: { 'pt-BR': 'Próteses', en: 'Prosthetics' },
  stimulants: { 'pt-BR': 'Estimulantes', en: 'Stimulants' },
  poisons: { 'pt-BR': 'Venenos', en: 'Poisons' },
  spices: { 'pt-BR': 'Especiarias', en: 'Spices' },
  drinks: { 'pt-BR': 'Bebidas', en: 'Drinks' },
  'single-use': { 'pt-BR': 'Uso Único', en: 'Single Use' },
  outfits: { 'pt-BR': 'Roupas', en: 'Outfits' },
  'protective-suits': { 'pt-BR': 'Trajes de Proteção', en: 'Protective Suits' },
  breathing: { 'pt-BR': 'Respiração', en: 'Breathing Gear' },
  computers: { 'pt-BR': 'Computadores e Dados', en: 'Computers and Data' },
  communication: { 'pt-BR': 'Comunicação', en: 'Communication' },
  sensors: { 'pt-BR': 'Visores e Detecção', en: 'Visors and Detection' },
  'casting-focus': { 'pt-BR': 'Focos de Poder', en: 'Power Focuses' },
  movement: { 'pt-BR': 'Locomoção', en: 'Movement' },
  carrying: { 'pt-BR': 'Transporte de Munição', en: 'Ammo Carriers' },
  mounts: { 'pt-BR': 'Apoios', en: 'Supports' },
  arrows: { 'pt-BR': 'Flechas, Virotes e Dardos', en: 'Arrows, Bolts and Darts' },
  magazines: { 'pt-BR': 'Cartuchos e Carregadores', en: 'Cartridges and Magazines' },
  'energy-cells': { 'pt-BR': 'Células de Energia', en: 'Energy Cells' },
  'heavy-ammo': { 'pt-BR': 'Munição Pesada', en: 'Heavy Ammunition' },
  explosives: { 'pt-BR': 'Explosivos', en: 'Explosives' },
  'clothing-mods': { 'pt-BR': 'Roupas', en: 'Clothing' },
  'shield-mods': { 'pt-BR': 'Escudos', en: 'Shields' },
  'body-mods': { 'pt-BR': 'Armaduras', en: 'Armor' },
  chassis: { 'pt-BR': 'Chassis', en: 'Chassis' },
  enhanced: { 'pt-BR': 'Aprimoradas', en: 'Enhanced' },
  'light-armor': { 'pt-BR': 'Leves', en: 'Light' },
  'medium-armor': { 'pt-BR': 'Médias', en: 'Medium' },
  'heavy-armor': { 'pt-BR': 'Pesadas', en: 'Heavy' },
  'vehicle-weapon': { 'pt-BR': 'Armas de Veículo', en: 'Vehicle Weapons' },
  'ship-weapon': { 'pt-BR': 'Armas de Nave', en: 'Ship Weapons' },
  'capital-weapon': { 'pt-BR': 'Armas de Nave Capital', en: 'Capital Ship Weapons' },
  'ship-launcher': { 'pt-BR': 'Lançadores de Nave', en: 'Ship Launchers' },
  'ship-ammo': { 'pt-BR': 'Munição de Nave', en: 'Ship Ammunition' },
  throwing: { 'pt-BR': 'Arremesso', en: 'Thrown' },
  bows: { 'pt-BR': 'Arcos e Bestas', en: 'Bows and Crossbows' },
  pistols: { 'pt-BR': 'Pistolas', en: 'Pistols' },
  smgs: { 'pt-BR': 'Submetralhadoras', en: 'Submachine Guns' },
  shotguns: { 'pt-BR': 'Escopetas', en: 'Shotguns' },
  rifles: { 'pt-BR': 'Rifles', en: 'Rifles' },
  'machine-guns': { 'pt-BR': 'Metralhadoras', en: 'Machine Guns' },
  'black-powder': { 'pt-BR': 'Pólvora Negra', en: 'Black Powder' },
  lasers: { 'pt-BR': 'Lasers', en: 'Lasers' },
  artillery: { 'pt-BR': 'Artilharia', en: 'Artillery' },
  flamethrowers: { 'pt-BR': 'Lança-Chamas', en: 'Flamethrowers' },
  mines: { 'pt-BR': 'Minas', en: 'Mines' },
  grenades: { 'pt-BR': 'Granadas', en: 'Grenades' },
  missiles: { 'pt-BR': 'Mísseis', en: 'Missiles' },
  launchers: { 'pt-BR': 'Lançadores', en: 'Launchers' },
  beasts: { 'pt-BR': 'Feras', en: 'Beasts' },
  humanoids: { 'pt-BR': 'Humanoides', en: 'Humanoids' },
  undead: { 'pt-BR': 'Mortos-Vivos', en: 'Undead' },
  elementals: { 'pt-BR': 'Elementais', en: 'Elementals' },
  monsters: { 'pt-BR': 'Monstros', en: 'Monsters' },
  robots: { 'pt-BR': 'Robôs', en: 'Robots' },
  machines: { 'pt-BR': 'Máquinas e Veículos', en: 'Machines and Vehicles' },
  plants: { 'pt-BR': 'Plantas', en: 'Plants' },
  spirits: { 'pt-BR': 'Espíritos', en: 'Spirits' },
  crowds: { 'pt-BR': 'Multidões', en: 'Crowds' },
  'power-users': { 'pt-BR': 'Usuários de Poderes', en: 'Power Users' },
  'ready-characters': { 'pt-BR': 'Personagens Prontos', en: 'Ready Characters' },
  'ancestral-edges': { 'pt-BR': 'Vantagens Raciais', en: 'Ancestral Edges' },
  talents: { 'pt-BR': 'Talentos', en: 'Talents' },
  'fighting-styles': { 'pt-BR': 'Estilos de Luta', en: 'Fighting Styles' },
  'weapon-focus': { 'pt-BR': 'Foco em Arma', en: 'Weapon Focus' },
  maneuvers: { 'pt-BR': 'Manobras', en: 'Maneuvers' },
  crew: { 'pt-BR': 'Tripulação', en: 'Crew' },
  driving: { 'pt-BR': 'Condução', en: 'Driving' },
  'weapon-properties': { 'pt-BR': 'Propriedades de Arma', en: 'Weapon Properties' },
  'armor-properties': { 'pt-BR': 'Propriedades de Armadura', en: 'Armor Properties' },
  'vehicle-rules': { 'pt-BR': 'Veículos', en: 'Vehicles' },
  'ship-rules': { 'pt-BR': 'Naves', en: 'Ships' },
  economy: { 'pt-BR': 'Economia e Oficina', en: 'Economy and Workshop' },
  backgrounds: { 'pt-BR': 'Antecedentes', en: 'Backgrounds' },
  'class-options': { 'pt-BR': 'Opções', en: 'Options' },
  locations: { 'pt-BR': 'Lugares', en: 'Locations' },
  maps: { 'pt-BR': 'Mapas', en: 'Maps' },
  organizations: { 'pt-BR': 'Organizações', en: 'Organizations' },
  environments: { 'pt-BR': 'Ambientes', en: 'Environments' },
  sights: { 'pt-BR': 'Miras', en: 'Sights' },
  'animals-and-tack': { 'pt-BR': 'Animais e Arreios', en: 'Animals and Tack' },
  surveillance: { 'pt-BR': 'Vigilância', en: 'Surveillance' },
}

/** What the books in the browser say of the steps of their trees. */
let named: Record<string, LocalizedText> = {}
let order: Record<string, number> = {}

export function setCategoryBooks(books: Record<string, Book>) {
  named = {}
  order = {}
  for (const b of Object.values(books))
    for (const [slug, def] of Object.entries(b.categories ?? {})) {
      const full = typeof def === 'object' && 'name' in def ? def : undefined
      named[slug] = (full?.name ?? def) as LocalizedText
      if (typeof full?.order === 'number') order[slug] = full.order
    }
}

const LAST = 1e9

/** Siblings in the order their book gives them; the others follow, by name. */
export const byCategory =
  (lang: string) =>
  (a: string, b: string): number =>
    (order[a] ?? LAST) - (order[b] ?? LAST) ||
    categoryLabel(a, lang).localeCompare(categoryLabel(b, lang))

function prettify(slug: string): string {
  return slug
    .split(/[-/]/)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

export function categoryLabel(slug: string | undefined, lang: string): string {
  if (!slug) return ''
  const key = lang.startsWith('pt') ? 'pt-BR' : 'en'
  // The book has the last word, even on the names that come with the app.
  return resolveText(named[slug], lang) || CATS[slug]?.[key] || prettify(slug)
}

/** "Star Wars · Melee · Lightsabers": every step down to the entry. */
export const categoryPath = (e: Entry, lang: string): string => stepsLabel(treeOf(e), lang)

export const stepsLabel = (steps: string[], lang: string): string =>
  steps.map((c) => categoryLabel(c, lang)).join(' · ')
