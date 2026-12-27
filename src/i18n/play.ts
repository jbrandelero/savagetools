/** Play mode: screen texts, plus a short reminder of each rule. The reminders
 *  are shown when none of the character's books explains the rule. */
export const playEn = {
  back: 'Back to the sheet',
  holdHint: 'Hold for the full rule',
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
    companions: 'Companions',
    notes: 'Notes',
    rolls: 'Dice',
  },
  noWeapons: 'No weapons on the sheet.',
  nothing: 'Nothing here yet. Add it on the sheet.',
  noText: "None of this character's books describes this item.",
  linkedTo: 'Skill linked to',
  lookup: 'Look up anything: skills, gear, rules…',
  clearLookup: 'Clear search',
  onSheet: 'On the sheet',
  inBooks: 'In the books',
  inNotes: 'In the notes',
  noResults: 'Nothing found.',
  effects: 'In effect now',
  noEffects: 'Nothing in effect.',
  activePowers: 'Powers still active',
  roll: 'Roll',
  modifiersFor: 'Modifiers',
  presets: 'Saved presets',
  skills: {
    academics:
      'History, law, literature and other scholarly subjects.',
    athletics:
      'Climbing, jumping, swimming, wrestling, throwing and catching.',
    battle:
      'Strategy and tactics; commanding troops.',
    boating:
      'Handling boats and ships.',
    'common-knowledge':
      'Everyday facts about the world, its people, places and customs.',
    driving:
      'Controlling ground vehicles.',
    electronics:
      'Using electronic devices and systems.',
    faith:
      'Arcane skill of those who draw power from a deity.',
    fighting:
      'Attacking in melee. Half of the die goes into Parry.',
    focus:
      'Arcane skill of those with an inborn gift.',
    gambling:
      'Playing games of chance, and spotting or pulling tricks in them.',
    hacking:
      'Programming and breaking into computer systems.',
    healing:
      'Treating Wounds, disease and poison; reading forensic clues.',
    intimidation:
      'Threatening and forcing others. Can Test a foe, resisted by Spirit.',
    languages:
      'Speaking and reading one language. Each language is its own skill.',
    notice:
      'Spotting, hearing and sensing what is around; reading people.',
    occult:
      'Knowledge of the supernatural, its creatures and rituals.',
    performance:
      'Singing, acting, playing and entertaining an audience.',
    persuasion:
      'Convincing others and improving their attitude.',
    piloting:
      'Controlling aircraft and spacecraft.',
    psionics:
      'Arcane skill of those who use the power of the mind.',
    repair:
      'Fixing machines and gadgets, or taking them apart.',
    research:
      'Finding information in libraries, archives and networks.',
    riding:
      'Mounting, controlling and fighting on a mount.',
    science:
      'Biology, chemistry, physics and other sciences.',
    shooting:
      'Attacking with bows, guns and other ranged weapons.',
    spellcasting:
      'Arcane skill of wizards and others who study magic.',
    stealth:
      'Hiding and moving unnoticed. Usually opposed by Notice.',
    survival:
      'Finding food, water and shelter; tracking and orientation.',
    taunt:
      'Mocking and provoking. Can Test a foe, resisted by Smarts.',
    thievery:
      'Picking locks and pockets, sleight of hand and disarming traps.',
    'weird-science':
      'Arcane skill of those who build strange devices.',
  } as Record<string, string>,
  book: {
    title: 'Spellbook',
    modifiers: 'Modifiers',
    description: 'Description',
    chosen: 'Selected modifiers',
    noModifiers: 'No modifiers for this power in the character’s books.',
    cast: 'Cast',
    use: 'Use these',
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
    entangled: 'Cannot move and is Vulnerable.',
    bound: 'Cannot move, and is Distracted and Vulnerable. Physical actions only to break free.',
    prone:
      '−2 to Fighting rolls and −2 Parry. Harder to hit from a distance. Standing up costs 2" of movement.',
    bleeding: 'Bleeding Out: rolls Vigor at the start of each turn or dies.',
    bennies: 'Spend one to reroll a Trait, recover from Shaken or try to Soak damage.',
    powerPoints: 'Energy spent to activate powers. Comes back with rest.',
    conviction:
      'Setting rule: spend a token to add a d6 to Trait and damage totals until the start of the next turn.',
    active: 'A power still in effect. 1 Power Point maintains it for another Duration.',
    injury: 'Stays until every Wound is healed, unless it is permanent.',
    unskilled: 'Attempting something without the skill: d4 with −2.',
    run: 'Adds the running die to Pace this turn. Any action in the same turn is at −2.',
    modifier:
      'Added to the next Trait rolls. Wounds, Fatigue and conditions already count on their own.',
    target: 'Number to reach. The default is 4. Melee attacks do not use it: tell the Game Master the total.',
  },
}

export const playPt: typeof playEn = {
  back: 'Voltar à ficha',
  holdHint: 'Segure para ver a regra completa',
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
    companions: 'Companheiros',
    notes: 'Notas',
    rolls: 'Dados',
  },
  noWeapons: 'Nenhuma arma na ficha.',
  nothing: 'Nada aqui ainda. Adicione na ficha.',
  noText: 'Nenhum livro deste personagem descreve este item.',
  linkedTo: 'Perícia ligada a',
  lookup: 'Consultar: perícias, itens, regras…',
  clearLookup: 'Limpar busca',
  onSheet: 'Na ficha',
  inBooks: 'Nos livros',
  inNotes: 'Nas anotações',
  noResults: 'Nada encontrado.',
  effects: 'Em efeito agora',
  noEffects: 'Nada em efeito.',
  activePowers: 'Poderes ainda ativos',
  roll: 'Rolar',
  modifiersFor: 'Modificadores',
  presets: 'Predefinições salvas',
  skills: {
    academics:
      'História, direito, literatura e outros temas de estudo.',
    athletics:
      'Escalar, saltar, nadar, agarrar, arremessar e apanhar.',
    battle:
      'Estratégia e tática; comandar tropas.',
    boating:
      'Conduzir barcos e navios.',
    'common-knowledge':
      'O que se sabe no dia a dia sobre o mundo, seus povos, lugares e costumes.',
    driving:
      'Controlar veículos terrestres.',
    electronics:
      'Usar aparelhos e sistemas eletrônicos.',
    faith:
      'Perícia arcana de quem recebe poder de uma divindade.',
    fighting:
      'Atacar corpo a corpo. Metade do dado entra no Aparar.',
    focus:
      'Perícia arcana de quem tem um dom inato.',
    gambling:
      'Jogos de azar, e perceber ou aplicar truques neles.',
    hacking:
      'Programar e invadir sistemas de computador.',
    healing:
      'Tratar Ferimentos, doenças e venenos; ler pistas forenses.',
    intimidation:
      'Ameaçar e coagir. Serve para Testar um inimigo, que resiste com Espírito.',
    languages:
      'Falar e ler um idioma. Cada idioma é uma perícia própria.',
    notice:
      'Ver, ouvir e sentir o que está em volta; ler as intenções das pessoas.',
    occult:
      'Conhecer o sobrenatural, suas criaturas e rituais.',
    performance:
      'Cantar, atuar, tocar e entreter uma plateia.',
    persuasion:
      'Convencer os outros e melhorar a atitude deles.',
    piloting:
      'Controlar aeronaves e espaçonaves.',
    psionics:
      'Perícia arcana de quem usa o poder da mente.',
    repair:
      'Consertar máquinas e aparelhos, ou desmontá-los.',
    research:
      'Achar informação em bibliotecas, arquivos e redes.',
    riding:
      'Montar, controlar e lutar sobre uma montaria.',
    science:
      'Biologia, química, física e outras ciências.',
    shooting:
      'Atacar com arcos, armas de fogo e outras armas à distância.',
    spellcasting:
      'Perícia arcana de magos e de quem estuda magia.',
    stealth:
      'Esconder-se e mover-se sem ser notado. Em geral, contra Perceber.',
    survival:
      'Achar comida, água e abrigo; rastrear e se orientar.',
    taunt:
      'Zombar e provocar. Serve para Testar um inimigo, que resiste com Astúcia.',
    thievery:
      'Abrir fechaduras, bater carteiras, prestidigitação e desarmar armadilhas.',
    'weird-science':
      'Perícia arcana de quem constrói aparelhos estranhos.',
  },
  book: {
    title: 'Livro de magias',
    modifiers: 'Modificadores',
    description: 'Descrição',
    chosen: 'Modificadores selecionados',
    noModifiers: 'Nenhum modificador para este poder nos livros do personagem.',
    cast: 'Conjurar',
    use: 'Usar estes',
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
    entangled: 'Não pode se mover e fica Vulnerável.',
    bound: 'Não pode se mover e fica Distraído e Vulnerável. Ações físicas, só para se soltar.',
    prone:
      '−2 em Lutar e −2 no Aparar. Mais difícil de acertar à distância. Levantar custa 2 quadros de movimento.',
    bleeding: 'Sangrando até a morte: rola Vigor no início de cada turno ou morre.',
    bennies:
      'Gaste um para rolar de novo uma Característica, se recuperar de Abalado ou tentar absorver dano.',
    powerPoints: 'Energia gasta para ativar poderes. Volta com descanso.',
    conviction:
      'Regra de cenário: gaste uma ficha para somar 1d6 aos totais de Característica e de dano até o início do próximo turno.',
    active: 'Um poder ainda em efeito. 1 Ponto de Poder o mantém por mais uma Duração.',
    injury: 'Fica até todos os Ferimentos sararem, a menos que seja permanente.',
    unskilled: 'Tentar algo sem ter a perícia: d4 com −2.',
    run: 'Soma o dado de corrida à Movimentação neste turno. Qualquer ação no mesmo turno sofre −2.',
    modifier:
      'Entra nas próximas rolagens de Característica. Ferimentos, Fadiga e estados já contam sozinhos.',
    target:
      'Número a alcançar. O padrão é 4. Ataques corpo a corpo não o usam: diga o total ao Mestre.',
  },
}
