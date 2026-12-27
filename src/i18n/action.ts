// Texts of the Action dialog: what each action is and how it ends.

export const ACTIONS = [
  'attack', 'shoot', 'power', 'area', 'disarm', 'grapple', 'crush', 'push', 'suppress', 'finish',
  'wild', 'desperate', 'called', 'touch', 'nonlethal', 'charge', 'offhand', 'smash',
  'support', 'test', 'firstaid',
  'move', 'run', 'stand', 'drop', 'withdraw',
  'recover', 'free', 'defend', 'aim', 'hold', 'pass',
  'trait', 'draw', 'reload', 'other', 'quick',
  'evade', 'resist', 'interrupt', 'freeAttack',
] as const
export type ActionKind = (typeof ACTIONS)[number]

export type ActionGroup = 'fight' | 'maneuver' | 'team' | 'move' | 'stance' | 'rest' | 'react'

export interface ActionTexts {
  title: string
  pick: string
  back: string
  groups: Record<ActionGroup, string>
  name: Record<ActionKind, string>
  what: Record<ActionKind, string>
  /** Lost, won, won with a raise, Critical Failure. */
  ends: Partial<Record<ActionKind, [string, string, string, string?]>>
  queue: string
  queueEmpty: string
  joker: string
  jokerHint: string
  execute: string
  penalty: string
  free: string
  counts: string
  countsHint: string
  remove: string
  earlier: string
  later: string
  step: string
  of: string
  skip: string
  endTurn: string
  editQueue: string
  nextUp: string
  did: string
  didEnd: string
  close: string
  crushRoll: string
  handGone: string
  clear: string
  onlyShaken: string
  tooMany: string
  weapon: string
  swapWeapon: string
  /** Opens the list of what costs no action. */
  freeOnes: string
  touchHint: string
  moreWeapons: string
  skill: string
  power: string
  ready: string
  notReady: string
  target: string
  /** After a melee attack, whose target number only the Game Master knows. */
  ask: string
  askTouch: string
  ifHit: Partial<Record<ActionKind, string>>
  situation: string
  modifiers: string
  total: string
  roll: string
  resisted: string
  resists: string
  foeTotal: string
  ranUp: string
  again: string
  damage: string
  rollDamage: string
  raise: string
  noWeapon: string
  noPower: string
  nothingToReload: string
  improvised: [string, string, string]
  warn: Record<'shaken' | 'stunned' | 'bound' | 'incapacitated' | 'defendAlone' | 'aimAlone', string>
}

export const actionEn: ActionTexts = {
  title: 'Action',
  pick: 'What are you going to do?',
  back: 'Actions',
  groups: {
    fight: 'Attack',
    maneuver: 'Attack maneuvers',
    team: 'Help and hinder',
    move: 'Movement',
    stance: 'Stance and state',
    rest: 'Other',
    react: 'Reactions, out of your turn',
  },
  name: {
    attack: 'Melee attack',
    shoot: 'Ranged attack',
    power: 'Use a power',
    support: 'Support',
    test: 'Test',
    grapple: 'Grapple',
    push: 'Push',
    disarm: 'Disarm',
    suppress: 'Suppressive fire',
    finish: 'Finishing move',
    defend: 'Defend',
    aim: 'Aim',
    hold: 'Hold',
    free: 'Break free',
    reload: 'Reload',
    trait: 'Use a skill',
    area: 'Area attack',
    crush: 'Crush',
    wild: 'Wild Attack',
    desperate: 'Desperate Attack',
    called: 'Called shot',
    touch: 'Touch attack',
    nonlethal: 'Nonlethal attack',
    charge: 'Mounted charge',
    offhand: 'Off-hand attack',
    smash: 'Break something',
    firstaid: 'Treat wounds',
    move: 'Move',
    run: 'Run',
    stand: 'Stand up',
    drop: 'Drop prone',
    withdraw: 'Withdraw from melee',
    recover: 'Recover',
    pass: 'Pass',
    draw: 'Draw or stow',
    quick: 'Free action',
    resist: 'Resist',
    interrupt: 'Interrupt',
    freeAttack: 'Free Attack',
    evade: 'Evade',
    other: 'Something else',
  },
  what: {
    attack: 'Fighting against the target’s Parry.',
    shoot: 'Shooting or throwing against 4, with Range and Cover.',
    power: 'Roll the arcane skill against 4 and pay the points.',
    support: 'Roll a fitting skill against 4: the ally gets +1, or +2 with a raise.',
    test: 'Any skill, resisted by the attribute it is linked to. Leaves the foe Distracted or Vulnerable.',
    grapple: 'Athletics resisted by Athletics. Leaves the foe Entangled, or Bound with a raise.',
    push: 'Strength resisted by Strength. Pushes 1", or 2" with a raise.',
    disarm: 'An attack on the hand (−4) or limb (−2) that holds the item.',
    suppress: 'One Shooting die over a Medium Blast Template. Spends three times the bullets and always has Recoil.',
    finish: 'Kills a helpless victim with a lethal weapon. No roll.',
    defend: '+4 Parry until your next turn. Takes the whole turn: no other action and no running.',
    aim: 'The whole turn still, aiming at one target. Next turn, ignore up to 4 points of penalties or add 2.',
    hold: 'Wait and act later. To interrupt someone, both roll Athletics.',
    free: 'Athletics, or Strength at −2. Success: from Bound to Entangled, or from Entangled to free.',
    reload: 'Takes an action, or as many as the weapon says.',
    trait: 'Any Trait roll against a target number.',
    area: 'Grenade, breath or template. Roll against 4: whoever is in the template is hit.',
    crush: 'Deals Strength damage to someone you hold Entangled or Bound.',
    wild: '+2 to Fighting and damage. You are Vulnerable until the end of your next turn.',
    desperate: '+2 or +4 to Fighting, and the same taken from the damage. Not with a Wild Attack.',
    called: 'Limb (−2), hand, head or vitals (−4). Head and vitals add 4 to damage.',
    touch: '+2 to Fighting just to touch the target. No weapon and no damage.',
    nonlethal: 'Knocks out instead of killing. Fists or blunt weapon; with the flat of a blade, −1.',
    charge: '+4 damage after riding 6" or more in a straight line toward the target.',
    offhand: 'An attack with the other hand: −2, unless Ambidextrous.',
    smash: 'Attack against the Parry of who holds it, or 2 if it is still. The damage has to match its Hardness, with no Aces and no bonus for a raise.',
    firstaid: 'Healing against 4 to stop bleeding or stabilize. Curing Wounds takes 10 minutes.',
    move: 'Walk up to your Pace. Climbing, crawling, swimming and rough ground cost double.',
    run: 'Adds the running die to Pace, once per turn. −2 to every action of the turn.',
    stand: 'Costs 2" of movement.',
    drop: 'Free. Ranged attacks from 3" or more suffer −4; in melee you lose 2 of Parry and Fighting.',
    withdraw: 'Each adjacent foe who is not Shaken or Stunned gets a Free Attack.',
    recover: 'Free, at the start of the turn: Spirit if Shaken, Vigor if Stunned.',
    pass: 'You do nothing this turn.',
    draw: 'Up to two items per turn, free. Each one beyond that is an action.',
    quick: 'Say a sentence or two, let go of an item.',
    resist: 'Free reaction: roll what the power or the maneuver asks for.',
    interrupt: 'Only on Hold: Athletics resisted by Athletics. The highest acts first.',
    freeAttack: 'A single attack out of your turn, with no other maneuver or Edge.',
    evade: 'A free reaction: Agility at −2 against what can be evaded.',
    other: 'Light a torch, look through the bag, open a door. No roll.',
  },
  ends: {
    support: ['No help this time.', 'The ally gets +1 to that roll.', 'The ally gets +2 to that roll.', 'It got in the way: the ally suffers −2.'],
    test: ['The foe resists.', 'The foe is Distracted or Vulnerable: you choose.', 'The foe is Distracted or Vulnerable, and also Shaken.'],
    grapple: ['The foe slips away.', 'The foe is Entangled. If they already were, Bound.', 'The foe is Bound. You are Vulnerable while it lasts.'],
    push: ['The foe holds their ground.', 'Pushed 1". They roll Athletics or fall prone.', 'Pushed 2". They roll Athletics at −2 or fall prone.'],
    disarm: ['Missed.', 'Hit: roll damage. If Shaken or Wounded, they roll Strength at −4 (hand) or −2 (limb), or drop the item.', 'Hit with a raise: roll damage. If Shaken or Wounded, they roll Strength at −4 (hand) or −2 (limb), or drop the item.'],
    suppress: ['Nobody ducks.', 'Everyone in the template that this total reaches is Distracted.', 'Those reached with a raise are hit, up to the Rate of Fire; the others are Distracted.'],
    area: ['Missed. It may deviate and hit someone else.', 'Everyone in the template is hit: roll damage for each one.', 'Everyone in the template is hit with a raise: roll damage for each one.'],
    smash: ['Missed.', 'Hit: roll the damage against the Hardness.', 'Hit: roll the damage against the Hardness, with no bonus for the raise.'],
    firstaid: ['Did not help.', 'It worked: the bleeding stops.', 'It worked with a raise.', 'It made things worse, if the wound allows it.'],
    recover: ['Still Shaken or Stunned: only free actions, or none if Stunned.', 'Recovered: act normally.', 'Recovered: act normally.'],
    resist: ['Did not resist.', 'Resisted.', 'Resisted with a raise.'],
    interrupt: ['Too late: you act after them, and are no longer on Hold.', 'You act first.', 'You act first.'],
    evade: ['Hit.', 'Got out of the way: no damage.', 'Got out of the way: no damage.'],
    free: ['Still held.', 'From Bound to Entangled, or from Entangled to free.', 'Free.'],
  },
  queue: 'Your turn',
  queueEmpty: 'Tap the actions in the order you will take them.',
  joker: 'I drew a Joker',
  jokerHint: '+2 to Trait and damage rolls this round',
  execute: 'Take the turn',
  penalty: 'Multi-Action',
  free: 'Free',
  counts: 'Action',
  countsHint: 'Tap if an Edge or weapon makes it free',
  remove: 'Remove',
  earlier: 'Move up',
  later: 'Move down',
  step: 'Step',
  of: 'of',
  skip: 'Skip',
  endTurn: 'End turn',
  editQueue: 'Change the plan',
  nextUp: 'Next',
  did: 'Done',
  didEnd: 'Done, end turn',
  close: 'Done',
  crushRoll: 'Roll damage',
  handGone: 'Nothing to draw on the sheet.',
  clear: 'Clear',
  onlyShaken: 'Only when Shaken or Stunned.',
  tooMany: 'At most three actions per turn.',
  weapon: 'Weapon',
  swapWeapon: 'Change weapon',
  freeOnes: 'Movement, free actions and reactions',
  touchHint: 'This power needs a touch. If the target resists being touched, roll Fighting.',
  moreWeapons: 'More',
  skill: 'Skill',
  power: 'Power',
  ready: 'In hand',
  notReady: 'Drawing it is a free action (two items per turn).',
  target: 'Target number',
  ask: 'Tell the Game Master the total. If it hit, roll the damage; if not, move on.',
  askTouch: 'Tell the Game Master the total to know whether you touched.',
  ifHit: {
    disarm: 'If it hit, roll the damage. A target Shaken or Wounded by it rolls Strength at −4 (hand) or −2 (limb), or drops the item.',
    smash: 'If it hit, roll the damage against its Hardness, with no bonus for a raise.',
  },
  situation: 'Target and maneuvers',
  modifiers: 'Modifiers',
  total: 'Total',
  roll: 'Roll',
  resisted: 'Resisted by',
  resists: 'The target rolls',
  foeTotal: 'Target’s total',
  ranUp: 'Ran 2" or more first (+2)',
  again: 'Roll again',
  damage: 'Damage',
  rollDamage: 'Roll damage',
  raise: 'Raise',
  noWeapon: 'No such weapon on the sheet.',
  noPower: 'No powers on the sheet.',
  nothingToReload: 'Every magazine is full.',
  improvised: ['Light improvised', 'Medium improvised', 'Heavy improvised'],
  warn: {
    shaken: 'Shaken: only free actions until you recover.',
    stunned: 'Stunned: no actions until you recover.',
    bound: 'Bound: the only physical action is to break free.',
    incapacitated: 'Incapacitated: no actions.',
    defendAlone: 'Defending takes the whole turn: no other action and no running.',
    aimAlone: 'Aiming takes the whole turn: no other action and no movement.',
  },
}

export const actionPt: ActionTexts = {
  title: 'Ação',
  pick: 'O que você vai fazer?',
  back: 'Ações',
  groups: {
    fight: 'Atacar',
    maneuver: 'Manobras de ataque',
    team: 'Ajudar e atrapalhar',
    move: 'Movimento',
    stance: 'Postura e estado',
    rest: 'Outras',
    react: 'Reações, fora do seu turno',
  },
  name: {
    attack: 'Atacar corpo a corpo',
    shoot: 'Atacar à distância',
    power: 'Usar um poder',
    support: 'Ajudar (Suporte)',
    test: 'Desafiar',
    grapple: 'Agarrar',
    push: 'Empurrar',
    disarm: 'Desarmar',
    suppress: 'Fogo de Supressão',
    finish: 'Golpe de Misericórdia',
    defend: 'Defender',
    aim: 'Mirar',
    hold: 'Aguardar',
    free: 'Soltar-se',
    reload: 'Recarregar',
    trait: 'Usar uma perícia',
    area: 'Ataque de área',
    crush: 'Apertar',
    wild: 'Ataque Selvagem',
    desperate: 'Ataque Desesperado',
    called: 'Ataque Localizado',
    touch: 'Ataque de Toque',
    nonlethal: 'Ataque não letal',
    charge: 'Investida montada',
    offhand: 'Mão inábil',
    smash: 'Quebrar algo',
    firstaid: 'Primeiros socorros',
    move: 'Mover',
    run: 'Correr',
    stand: 'Levantar-se',
    drop: 'Jogar-se no chão',
    withdraw: 'Sair do corpo a corpo',
    recover: 'Recuperar-se',
    pass: 'Passar a vez',
    draw: 'Sacar ou guardar',
    quick: 'Ação livre',
    resist: 'Resistir',
    interrupt: 'Interromper',
    freeAttack: 'Ataque Livre',
    evade: 'Evadir',
    other: 'Outra coisa',
  },
  what: {
    attack: 'Lutar contra o Aparar do alvo.',
    shoot: 'Atirar ou arremessar contra 4, com Distância e Cobertura.',
    power: 'Role a perícia arcana contra 4 e pague os pontos.',
    support: 'Role uma perícia que sirva contra 4: o aliado ganha +1, ou +2 com ampliação.',
    test: 'Teste resistido: qualquer perícia, contra o atributo ligado a ela. Deixa o alvo Distraído ou Vulnerável.',
    grapple: 'Teste resistido de Atletismo. Deixa o alvo Enredado, ou Preso com ampliação.',
    push: 'Teste resistido de Força. Empurra 1 quadro, ou 2 com ampliação.',
    disarm: 'Um ataque na mão (−4) ou no membro (−2) que segura o item.',
    suppress: 'Um dado de Atirar em um Modelo Médio. Gasta três vezes as balas e sempre tem Recuo.',
    finish: 'Mata uma vítima indefesa com uma arma letal. Sem rolagem.',
    defend: '+4 no Aparar até o seu próximo turno. Toma o turno inteiro: sem outra ação e sem correr.',
    aim: 'O turno todo parado, mirando em um alvo. No próximo, ignore até 4 pontos de penalidade ou some 2.',
    hold: 'Espere e aja depois. Para interromper alguém, os dois rolam Atletismo.',
    free: 'Atletismo, ou Força com −2. Sucesso: de Preso para Enredado, ou de Enredado para livre.',
    reload: 'Gasta uma ação, ou quantas a arma pedir.',
    trait: 'Qualquer rolagem de Característica contra uma Dificuldade.',
    area: 'Granada, sopro ou modelo. Role contra 4: quem está no modelo é atingido.',
    crush: 'Causa dano de Força em quem você mantém Enredado ou Preso.',
    wild: '+2 em Lutar e no dano. Você fica Vulnerável até o fim do seu próximo turno.',
    desperate: '+2 ou +4 em Lutar, e o mesmo tanto a menos no dano. Não combina com Ataque Selvagem.',
    called: 'Membro (−2), mão, cabeça ou órgãos vitais (−4). Cabeça e órgãos vitais somam 4 ao dano.',
    touch: '+2 em Lutar só para encostar no alvo. Sem arma e sem dano.',
    nonlethal: 'Nocauteia em vez de matar. Punhos ou arma contundente; com o lado chato da lâmina, −1.',
    charge: '+4 no dano depois de cavalgar 6 quadros ou mais em linha reta até o alvo.',
    offhand: 'Um ataque com a outra mão: −2, a não ser que seja Ambidestro.',
    smash: 'Ataque contra o Aparar de quem segura, ou 2 se estiver imóvel. O dano precisa alcançar a Dureza, sem Ases e sem bônus por ampliação.',
    firstaid: 'Curar contra 4 para estancar ou estabilizar. Tratar Ferimentos leva 10 minutos.',
    move: 'Ande até a sua Movimentação. Escalar, rastejar, nadar e terreno acidentado custam o dobro.',
    run: 'Soma o dado de corrida à Movimentação, uma vez por turno. −2 em todas as ações do turno.',
    stand: 'Custa 2 quadros de movimento.',
    drop: 'Livre. Ataques à distância de 3 quadros ou mais sofrem −4; no corpo a corpo você perde 2 em Aparar e em Lutar.',
    withdraw: 'Cada oponente adjacente que não esteja Abalado ou Atordoado ganha um Ataque Livre.',
    recover: 'Livre, no começo do turno: Espírito se Abalado, Vigor se Atordoado.',
    pass: 'Você não faz nada neste turno.',
    draw: 'Até dois itens por turno, de graça. Cada um além disso é uma ação.',
    quick: 'Falar uma ou duas frases, largar um item.',
    resist: 'Reação livre: role o que o poder ou a manobra pedir.',
    interrupt: 'Só se estiver Aguardando: Atletismo resistido por Atletismo. O maior age primeiro.',
    freeAttack: 'Um único ataque fora do seu turno, sem outra manobra ou Vantagem.',
    evade: 'Reação livre: Agilidade com −2 contra o que pode ser evadido.',
    other: 'Acender uma tocha, procurar na mochila, abrir uma porta. Sem rolagem.',
  },
  ends: {
    support: ['A ajuda não funcionou.', 'O aliado soma +1 naquela rolagem.', 'O aliado soma +2 naquela rolagem.', 'Atrapalhou: o aliado sofre −2.'],
    test: ['O alvo resiste.', 'O alvo fica Distraído ou Vulnerável, à sua escolha.', 'O alvo fica Distraído ou Vulnerável, e também Abalado.'],
    grapple: ['O alvo escapa.', 'O alvo fica Enredado. Se já estava, fica Preso.', 'O alvo fica Preso. Você fica Vulnerável enquanto durar.'],
    push: ['O alvo aguenta firme.', 'Empurrado 1 quadro. Ele rola Atletismo ou cai prostrado.', 'Empurrado 2 quadros. Ele rola Atletismo com −2 ou cai prostrado.'],
    disarm: ['Errou.', 'Acertou: role o dano. Se o alvo ficar Abalado ou Ferido, rola Força com −4 (mão) ou −2 (membro), ou larga o item.', 'Acertou com ampliação: role o dano. Se o alvo ficar Abalado ou Ferido, rola Força com −4 (mão) ou −2 (membro), ou larga o item.'],
    suppress: ['Ninguém se abaixa.', 'Quem está no modelo e é alcançado por este total fica Distraído.', 'Quem é alcançado com ampliação é atingido, até o limite da CdT; os outros ficam Distraídos.'],
    area: ['Errou. Pode desviar e acertar outra pessoa.', 'Todos no modelo são atingidos: role o dano de cada um.', 'Todos no modelo são atingidos com ampliação: role o dano de cada um.'],
    smash: ['Errou.', 'Acertou: role o dano contra a Dureza.', 'Acertou: role o dano contra a Dureza, sem bônus pela ampliação.'],
    firstaid: ['Não ajudou.', 'Funcionou: o sangramento para.', 'Funcionou com ampliação.', 'Piorou, se o ferimento permitir.'],
    recover: ['Continua Abalado ou Atordoado: só ações livres, ou nenhuma se Atordoado.', 'Recuperado: aja normalmente.', 'Recuperado: aja normalmente.'],
    resist: ['Não resistiu.', 'Resistiu.', 'Resistiu com ampliação.'],
    interrupt: ['Tarde demais: você age depois dele e deixa de Aguardar.', 'Você age primeiro.', 'Você age primeiro.'],
    evade: ['Atingido.', 'Saiu do caminho: nenhum dano.', 'Saiu do caminho: nenhum dano.'],
    free: ['Continua preso.', 'De Preso para Enredado, ou de Enredado para livre.', 'Livre.'],
  },
  queue: 'Seu turno',
  queueEmpty: 'Toque nas ações na ordem em que vai fazê-las.',
  joker: 'Saiu Curinga',
  jokerHint: '+2 em Características e dano nesta rodada',
  execute: 'Executar turno',
  penalty: 'Ações Múltiplas',
  free: 'Livre',
  counts: 'Ação',
  countsHint: 'Toque se uma Vantagem ou arma fizer dela uma ação livre',
  remove: 'Tirar',
  earlier: 'Subir',
  later: 'Descer',
  step: 'Passo',
  of: 'de',
  skip: 'Pular',
  endTurn: 'Encerrar turno',
  editQueue: 'Mudar o plano',
  nextUp: 'Próxima',
  did: 'Feito',
  didEnd: 'Feito, encerrar turno',
  close: 'Pronto',
  crushRoll: 'Rolar dano',
  handGone: 'Nada para sacar na ficha.',
  clear: 'Limpar',
  onlyShaken: 'Só quando Abalado ou Atordoado.',
  tooMany: 'No máximo três ações por turno.',
  weapon: 'Arma',
  swapWeapon: 'Trocar de arma',
  freeOnes: 'Movimento, ações livres e reações',
  touchHint: 'Este poder precisa de toque. Se o alvo não quiser ser tocado, role Lutar.',
  moreWeapons: 'Mais',
  skill: 'Perícia',
  power: 'Poder',
  ready: 'Em mãos',
  notReady: 'Sacar é ação livre (dois itens por turno).',
  target: 'Dificuldade',
  ask: 'Diga o total ao Mestre. Se acertou, role o dano; se errou, siga em frente.',
  askTouch: 'Diga o total ao Mestre para saber se tocou.',
  ifHit: {
    disarm: 'Se acertou, role o dano. Se o alvo ficar Abalado ou Ferido, rola Força com −4 (mão) ou −2 (membro), ou larga o item.',
    smash: 'Se acertou, role o dano contra a Dureza, sem bônus pela ampliação.',
  },
  situation: 'Alvo e manobras',
  modifiers: 'Modificadores',
  total: 'Total',
  roll: 'Rolar',
  resisted: 'Resistida por',
  resists: 'O alvo rola',
  foeTotal: 'Total do alvo',
  ranUp: 'Correu 2 quadros ou mais antes (+2)',
  again: 'Rolar de novo',
  damage: 'Dano',
  rollDamage: 'Rolar dano',
  raise: 'Ampliação',
  noWeapon: 'Nenhuma arma assim na ficha.',
  noPower: 'Nenhum poder na ficha.',
  nothingToReload: 'Todos os carregadores estão cheios.',
  improvised: ['Improvisada leve', 'Improvisada média', 'Improvisada pesada'],
  warn: {
    shaken: 'Abalado: só ações livres até se recuperar.',
    stunned: 'Atordoado: sem ações até se recuperar.',
    bound: 'Preso: a única ação física é se soltar.',
    incapacitated: 'Incapacitado: sem ações.',
    defendAlone: 'Defender toma o turno inteiro: sem outra ação e sem correr.',
    aimAlone: 'Mirar toma o turno inteiro: sem outra ação e sem se mover.',
  },
}
