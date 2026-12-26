/** Play mode: screen texts, plus a short reminder of each rule. The reminders
 *  are shown when none of the character's books explains the rule. */
export const playEn = {
  back: 'Back to the sheet',
  info: 'About',
  hintKey: 'Press F11 to play in full screen.',
  hintTouch: 'Play in full screen: tap the button.',
  fullscreen: 'Full screen',
  exitFullscreen: 'Leave full screen',
  dismiss: 'Dismiss',
  tabs: {
    status: 'Status',
    traits: 'Traits',
    combat: 'Combat',
    powers: 'Powers',
    edges: 'Edges',
    gear: 'Gear',
    notes: 'Notes',
    rolls: 'Dice',
  },
  noWeapons: 'No weapons on the sheet.',
  nothing: 'Nothing here yet. Add it on the sheet.',
  noText: "None of this character's books describes this item.",
  linkedTo: 'Skill linked to',
  book: {
    title: 'Spellbook',
    modifiers: 'Modifiers',
    description: 'Description',
    chosen: 'Selected modifiers',
    noModifiers: 'No modifiers for this power in the character’s books.',
    cast: 'Cast',
    favorite: 'Favorite preset',
    unfavorite: 'Remove from favorites',
    pickFirst: 'Select a modifier to save a preset.',
    saved: 'Preset added to favorites',
    remove: 'Remove preset',
    noSkill: 'Choose the arcane skill on the sheet to cast.',
    noPP: 'Not enough Power Points.',
  },
  about: {
    agility: 'Nimbleness, speed and dexterity.',
    smarts: 'Intellect, perception and quick thinking.',
    spirit: 'Willpower and inner strength. Rolled to recover from Shaken.',
    strength: 'Raw physical power. Added to melee damage and sets how much can be carried.',
    vigor:
      'Endurance and health. Half of the die plus 2 is the base Toughness; also rolled to Soak.',
    pace: 'Inches moved per turn. The number shown already counts Wounds and conditions.',
    parry: 'Target number to be hit in melee: 2 plus half the Fighting die, plus gear.',
    toughness: 'Damage must reach this number to hurt. The armor included is in parentheses.',
    wounds: 'Each Wound is −1 to Pace and to every Trait roll, up to −3.',
    fatigue:
      'Each level is −1 to every Trait roll. Past Exhausted, the character is Incapacitated.',
    shaken:
      'Can only move and take free actions. At the start of the turn, roll Spirit to recover, or spend a Benny at any time.',
    incapacitated: 'Out of action: cannot act until healed.',
    distracted: '−2 to Trait rolls until the end of the next turn.',
    vulnerable: 'Rolls against the character get +2 until the end of their next turn.',
    stunned:
      'Falls prone, is Distracted and Vulnerable, and cannot move or act. Rolls Vigor at the start of each turn to recover.',
    entangled: 'Cannot move and is Distracted.',
    bound: 'Cannot move, and is Distracted and Vulnerable. Physical actions only to break free.',
    prone:
      '−2 to Fighting rolls and −2 Parry. Harder to hit from a distance. Standing up costs 2" of movement.',
    bleeding: 'Bleeding Out: rolls Vigor at the start of each turn or dies.',
    bennies: 'Spend one to reroll a Trait, recover from Shaken or try to Soak damage.',
    powerPoints: 'Energy spent to activate powers. Comes back with rest.',
    conviction:
      'Setting rule: spend a token to add a d6 to Trait and damage totals until the start of the next turn.',
    unskilled: 'Attempting something without the skill: d4 with −2.',
    run: 'Adds the running die to Pace this turn. Any action in the same turn is at −2.',
    modifier:
      'Added to the next Trait rolls. Wounds, Fatigue and conditions already count on their own.',
    target: 'Number to reach. The default is 4; against a creature in melee, use its Parry.',
    takeHit:
      'Enter the damage and the AP of the hit. The app compares them with Toughness and shows the result before applying it.',
  },
}

export const playPt: typeof playEn = {
  back: 'Voltar à ficha',
  info: 'Sobre',
  hintKey: 'Aperte F11 para jogar em tela cheia.',
  hintTouch: 'Jogue em tela cheia: toque no botão.',
  fullscreen: 'Tela cheia',
  exitFullscreen: 'Sair da tela cheia',
  dismiss: 'Dispensar',
  tabs: {
    status: 'Situação',
    traits: 'Perícias',
    combat: 'Combate',
    powers: 'Poderes',
    edges: 'Vantagens',
    gear: 'Itens',
    notes: 'Notas',
    rolls: 'Dados',
  },
  noWeapons: 'Nenhuma arma na ficha.',
  nothing: 'Nada aqui ainda. Adicione na ficha.',
  noText: 'Nenhum livro deste personagem descreve este item.',
  linkedTo: 'Perícia ligada a',
  book: {
    title: 'Livro de magias',
    modifiers: 'Modificadores',
    description: 'Descrição',
    chosen: 'Modificadores selecionados',
    noModifiers: 'Nenhum modificador para este poder nos livros do personagem.',
    cast: 'Conjurar',
    favorite: 'Favoritar predefinição',
    unfavorite: 'Remover dos favoritos',
    pickFirst: 'Selecione um modificador para salvar uma predefinição.',
    saved: 'Predefinição adicionada aos favoritos',
    remove: 'Remover predefinição',
    noSkill: 'Escolha a perícia arcana na ficha para conjurar.',
    noPP: 'Pontos de Poder insuficientes.',
  },
  about: {
    agility: 'Agilidade, rapidez e destreza.',
    smarts: 'Intelecto, percepção e raciocínio rápido.',
    spirit: 'Força de vontade. É a rolagem para se recuperar de Abalado.',
    strength: 'Potência física. Soma no dano corpo a corpo e define quanto dá para carregar.',
    vigor:
      'Resistência e saúde. Metade do dado mais 2 é a Resistência básica; também é a rolagem de absorção.',
    pace: 'Quadros percorridos por turno. O número mostrado já conta Ferimentos e estados.',
    parry:
      'Número para ser atingido corpo a corpo: 2 mais metade do dado de Lutar, mais o equipamento.',
    toughness:
      'O dano precisa alcançar este número para machucar. Entre parênteses, a armadura já incluída.',
    wounds:
      'Cada Ferimento dá −1 na Movimentação e em todas as rolagens de Característica, até −3.',
    fatigue:
      'Cada nível dá −1 em todas as rolagens de Característica. Depois de Exausto, o personagem fica Incapacitado.',
    shaken:
      'Só pode se mover e fazer ações livres. No início do turno, role Espírito para se recuperar, ou gaste um Bene a qualquer momento.',
    incapacitated: 'Fora de combate: não age até ser curado.',
    distracted: '−2 nas rolagens de Característica até o fim do próximo turno.',
    vulnerable: 'Rolagens contra o personagem recebem +2 até o fim do próximo turno dele.',
    stunned:
      'Cai, fica Distraído e Vulnerável, e não se move nem age. Rola Vigor no início de cada turno para se recuperar.',
    entangled: 'Não pode se mover e fica Distraído.',
    bound: 'Não pode se mover e fica Distraído e Vulnerável. Ações físicas, só para se soltar.',
    prone:
      '−2 em Lutar e −2 no Aparar. Mais difícil de acertar à distância. Levantar custa 2 quadros de movimento.',
    bleeding: 'Sangrando até a morte: rola Vigor no início de cada turno ou morre.',
    bennies:
      'Gaste um para rolar de novo uma Característica, se recuperar de Abalado ou tentar absorver dano.',
    powerPoints: 'Energia gasta para ativar poderes. Volta com descanso.',
    conviction:
      'Regra de cenário: gaste uma ficha para somar 1d6 aos totais de Característica e de dano até o início do próximo turno.',
    unskilled: 'Tentar algo sem ter a perícia: d4 com −2.',
    run: 'Soma o dado de corrida à Movimentação neste turno. Qualquer ação no mesmo turno sofre −2.',
    modifier:
      'Entra nas próximas rolagens de Característica. Ferimentos, Fadiga e estados já contam sozinhos.',
    target:
      'Número a alcançar. O padrão é 4; corpo a corpo contra uma criatura, use o Aparar dela.',
    takeHit:
      'Informe o dano e a PA do golpe. O app compara com a Resistência e mostra o resultado antes de aplicar.',
  },
}
