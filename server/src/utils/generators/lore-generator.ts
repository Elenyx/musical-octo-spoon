// Dynamic story content generator
// Creates lore fragments, descriptions, and narrative elements for the universe

export class LoreGenerator {
  private static readonly THEMES = [
    'ancient civilization', 'lost technology', 'cosmic mystery',
    'alien artifact', 'forgotten war', 'stellar phenomenon',
    'mysterious signal', 'abandoned colony', 'quantum anomaly',
    'void entity', 'stellar empire', 'cosmic horror', 'dimensional rift'
  ];

  private static readonly ADJECTIVES = [
    'ancient', 'mysterious', 'forgotten', 'enigmatic', 'cosmic',
    'stellar', 'quantum', 'alien', 'abandoned', 'sacred', 'cursed',
    'ethereal', 'primordial', 'arcane', 'forbidden', 'legendary'
  ];

  private static readonly NOUNS = [
    'civilization', 'technology', 'artifact', 'signal', 'colony',
    'phenomenon', 'anomaly', 'structure', 'device', 'relic',
    'monument', 'temple', 'fortress', 'laboratory', 'observatory'
  ];

  // Sector-specific lore components
  private static readonly SECTOR_TYPES = {
    EMPTY: {
      descriptions: [
        'A vast emptiness stretches before you, broken only by the distant twinkle of stars.',
        'This sector appears devoid of matter, a perfect vacuum of space.',
        'Nothing but the cold void of interstellar space fills this region.'
      ],
      mysteries: [
        'Scans detect faint quantum fluctuations that shouldn\'t exist in empty space.',
        'Ancient navigation beacons suggest this emptiness was once filled with something.',
        'Subspace echoes hint at events that occurred here millennia ago.'
      ]
    },
    ASTEROID_FIELD: {
      descriptions: [
        'Countless asteroids drift through this chaotic field, remnants of a shattered planet.',
        'Rocky debris forms a dangerous maze that tests even the most skilled pilots.',
        'Mineral-rich asteroids promise wealth to those brave enough to mine them.'
      ],
      mysteries: [
        'Some asteroids show signs of artificial construction rather than natural formation.',
        'Strange energy signatures emanate from the largest asteroids in the field.',
        'Navigation logs suggest this field wasn\'t always so... populated.'
      ]
    },
    NEBULA: {
      descriptions: [
        'Swirling clouds of gas and dust create a breathtaking cosmic display.',
        'The nebula\'s radiation interferes with sensors, hiding secrets within.',
        'Beautiful yet dangerous, the nebula\'s energies could power entire civilizations.'
      ],
      mysteries: [
        'Unusual concentrations of exotic matter defy scientific explanation.',
        'Whispering electromagnetic signals seem to form coherent patterns.',
        'The nebula appears to be... alive, responding to nearby ships.'
      ]
    },
    PLANETARY_SYSTEM: {
      descriptions: [
        'A complex system of planets orbits a stable star, each world unique.',
        'Diverse planets offer opportunities for exploration and colonization.',
        'This system shows signs of past habitation and current activity.'
      ],
      mysteries: [
        'One planet appears to have moved from its expected orbital position.',
        'Ancient orbital structures suggest this system was engineered.',
        'Multiple planets show simultaneous atmospheric changes.'
      ]
    },
    SPACE_STATION: {
      descriptions: [
        'A massive orbital platform serves as a hub for trade and diplomacy.',
        'Automated systems maintain the station despite apparent abandonment.',
        'This station shows signs of recent activity and potential inhabitants.'
      ],
      mysteries: [
        'The station\'s AI seems unusually... aware of your presence.',
        'Some sections appear to have been deliberately sealed off.',
        'The station broadcasts a distress signal that doesn\'t match its condition.'
      ]
    },
    WORMHOLE: {
      descriptions: [
        'A swirling vortex of distorted space-time offers passage to distant regions.',
        'The wormhole\'s event horizon pulses with unstable energies.',
        'This gateway could connect you to unexplored regions of the galaxy.'
      ],
      mysteries: [
        'The wormhole appears artificially created rather than natural.',
        'Exit points don\'t match known sectors in the galactic database.',
        'Something seems to be coming through from the other side.'
      ]
    },
    ANOMALY: {
      descriptions: [
        'Reality itself seems uncertain in this region of space.',
        'Strange phenomena defy the laws of physics as you understand them.',
        'This anomaly could hold the key to revolutionary discoveries.'
      ],
      mysteries: [
        'Time appears to flow differently within the anomaly\'s influence.',
        'Multiple versions of the same objects exist simultaneously.',
        'The anomaly seems to be... learning from your interactions.'
      ]
    }
  };

  // Quest lore components
  private static readonly QUEST_THEMES = {
    EXPLORATION: {
      hooks: [
        'Ancient star charts point to a discovery that could change everything.',
        'A distress signal from an unexplored region requires investigation.',
        'Rumors speak of a legendary sector that holds unimaginable treasures.'
      ],
      complications: [
        'Hostile creatures guard the secrets you seek.',
        'The environment itself seems to resist your intrusion.',
        'Rival explorers have already begun their search.'
      ]
    },
    COMBAT: {
      hooks: [
        'A dangerous entity threatens the safety of nearby colonies.',
        'Pirates have established a base that must be eliminated.',
        'An ancient guardian awakens to protect its domain.'
      ],
      complications: [
        'The enemy has allies you didn\'t anticipate.',
        'The battlefield shifts unpredictably during combat.',
        'Your weapons seem less effective than expected.'
      ]
    },
    COLLECTION: {
      hooks: [
        'Rare resources are needed to complete an important project.',
        'Ancient artifacts must be gathered to unlock lost knowledge.',
        'A collection of items holds the key to a greater mystery.'
      ],
      complications: [
        'The items are scattered across dangerous territories.',
        'Others seek the same collection for their own purposes.',
        'Some items appear to be... alive.'
      ]
    }
  };

  /**
   * Generate sector description based on type
   */
  static generateSectorDescription(sectorType: keyof typeof this.SECTOR_TYPES, dangerLevel: number = 1): string {
    const typeData = this.SECTOR_TYPES[sectorType];
    if (!typeData) {
      return this.generateGenericDescription();
    }

    const baseDesc = this.randomElement(typeData.descriptions);
    const dangerModifier = dangerLevel > 5 ? ' Extreme danger detected.' : dangerLevel > 3 ? ' Caution advised.' : '';

    return `${baseDesc}${dangerModifier}`;
  }

  /**
   * Generate sector mystery/lore
   */
  static generateSectorMystery(sectorType: keyof typeof this.SECTOR_TYPES): string {
    const typeData = this.SECTOR_TYPES[sectorType];
    if (!typeData || !typeData.mysteries) {
      return this.generateDiscoveryLore();
    }

    return this.randomElement(typeData.mysteries);
  }

  /**
   * Generate quest description and hook
   */
  static generateQuestLore(questType: keyof typeof this.QUEST_THEMES, difficulty: number = 1): {
    description: string;
    hook: string;
    complication: string;
  } {
    const themeData = this.QUEST_THEMES[questType];
    if (!themeData) {
      return {
        description: this.generateGenericDescription(),
        hook: this.generateGenericHook(),
        complication: this.generateGenericComplication()
      };
    }

    const hook = this.randomElement(themeData.hooks);
    const complication = this.randomElement(themeData.complications);
    const description = this.generateQuestDescription(questType, difficulty);

    return { description, hook, complication };
  }

  /**
   * Generate creature description and behavior
   */
  static generateCreatureLore(creatureType?: string): {
    description: string;
    behavior: string;
    weakness?: string | undefined;
  } {
    const descriptions = [
      'This creature evolved in the harsh vacuum of space, developing unique adaptations.',
      'Ancient genetic experiments may have created this being, or it may be a natural evolution.',
      'The creature\'s form defies conventional biology, suggesting alien origins.',
      'Energy patterns suggest this entity may not be entirely physical in nature.',
      'The creature shows signs of intelligence, possibly even sapience.'
    ];

    const behaviors = [
      'It hunts in packs, using coordinated tactics to overwhelm prey.',
      'The creature appears solitary, defending a large territory aggressively.',
      'It seems to feed on energy rather than matter, draining ship systems.',
      'The entity phases in and out of reality, making it difficult to target.',
      'It communicates through bioluminescent patterns and electromagnetic pulses.'
    ];

    const weaknesses = [
      'Vulnerable to electromagnetic pulses that disrupt its energy patterns.',
      'Weak against concentrated plasma weapons that can burn through its defenses.',
      'Susceptible to sonic weapons that interfere with its navigation senses.',
      'Cannot withstand the intense radiation from certain stellar phenomena.',
      'Relies on a central core that, if damaged, causes catastrophic failure.'
    ];

    return {
      description: this.randomElement(descriptions),
      behavior: this.randomElement(behaviors),
      weakness: Math.random() < 0.7 ? this.randomElement(weaknesses) : undefined
    };
  }

  /**
   * Generate item/artifact lore
   */
  static generateItemLore(itemType: string = 'artifact'): {
    origin: string;
    power: string;
    curse?: string | undefined;
  } {
    const origins = [
      'Created by an ancient civilization that spanned multiple star systems.',
      'Forged in the heart of a dying star using exotic matter.',
      'Discovered in a quantum anomaly that exists outside normal time.',
      'Crafted by void entities for purposes unknown to mortals.',
      'Recovered from a derelict alien spacecraft of unknown origin.'
    ];

    const powers = [
      'Amplifies the user\'s natural abilities beyond normal limits.',
      'Allows manipulation of local spacetime, bending reality.',
      'Grants access to knowledge from civilizations long extinct.',
      'Channels cosmic energies that can power entire starships.',
      'Creates protective fields that defy conventional weapons.'
    ];

    const curses = [
      'The item slowly drains the life force of its user over time.',
      'Using it attracts the attention of powerful void entities.',
      'It causes temporal distortions that age the user prematurely.',
      'The power comes at the cost of the user\'s sanity and memories.',
      'Extended use causes the user to phase between realities.'
    ];

    return {
      origin: this.randomElement(origins),
      power: this.randomElement(powers),
      curse: Math.random() < 0.4 ? this.randomElement(curses) : undefined
    };
  }

  /**
   * Generate faction/guild backstory
   */
  static generateFactionLore(): {
    origin: string;
    goal: string;
    reputation: string;
  } {
    const origins = [
      'Founded by survivors of a catastrophic stellar event that destroyed their homeworld.',
      'Created as a secret society to protect ancient knowledge from falling into the wrong hands.',
      'Emerged from the remnants of a galactic empire that collapsed millennia ago.',
      'Formed by explorers who discovered something that changed their understanding of the universe.',
      'Established by traders who found a way to navigate the dangerous void between stars.'
    ];

    const goals = [
      'To explore every corner of the galaxy and document its secrets.',
      'To protect humanity from threats that lurk in the depths of space.',
      'To amass wealth and power through trade and conquest.',
      'To unlock the mysteries of the universe through science and discovery.',
      'To establish a new order based on ancient, forgotten wisdom.'
    ];

    const reputations = [
      'Known for their ruthless efficiency and willingness to do whatever it takes.',
      'Respected for their technological prowess and scientific achievements.',
      'Feared for their combat capabilities and military might.',
      'Trusted for their diplomatic skills and fair dealings.',
      'Mysterious, with motives that remain unclear to outsiders.'
    ];

    return {
      origin: this.randomElement(origins),
      goal: this.randomElement(goals),
      reputation: this.randomElement(reputations)
    };
  }

  /**
   * Generate random encounter description
   */
  static generateEncounterLore(): string {
    const encounters = [
      'Your sensors detect an unusual energy signature approaching at high velocity.',
      'A derelict spacecraft drifts nearby, its running lights still active.',
      'Strange electromagnetic interference disrupts your communications.',
      'Multiple contacts appear on long-range scanners, moving in formation.',
      'A subspace anomaly begins to form, potentially creating a wormhole.',
      'Ancient navigation beacons activate, broadcasting a message in an unknown language.',
      'Your ship\'s AI detects patterns in the cosmic background radiation.',
      'A distress beacon activates, but the source appears to be moving away.'
    ];

    return this.randomElement(encounters);
  }

  // Legacy methods for backward compatibility
  static generateDiscoveryLore(): string {
    const theme = this.randomElement(this.THEMES);
    const adjective = this.randomElement(this.ADJECTIVES);
    const noun = this.randomElement(this.NOUNS);

    return `Scans reveal traces of a ${theme}. The ${adjective} ${noun} suggests this sector holds secrets from a bygone era.`;
  }

  static generatePlanetDescription(): string {
    const features = [
      'crystalline formations', 'bioluminescent flora', 'ancient ruins',
      'volcanic activity', 'frozen oceans', 'dense atmosphere',
      'magnetic anomalies', 'exotic minerals', 'alien ecosystem'
    ];

    const feature = this.randomElement(features);
    return `This planet features ${feature} that could hold valuable resources or ancient secrets.`;
  }

  static generateLegacyCreatureLore(): string {
    const behaviors = [
      'migratory patterns', 'territorial defense', 'pack hunting',
      'energy harvesting', 'camouflage abilities', 'communication signals'
    ];

    const behavior = this.randomElement(behaviors);
    return `The creature exhibits ${behavior}, suggesting complex social structures or survival adaptations.`;
  }

  // Private helper methods
  private static generateGenericDescription(): string {
    return this.generateDiscoveryLore();
  }

  private static generateGenericHook(): string {
    return 'A mysterious opportunity presents itself, promising great rewards for those brave enough to seize it.';
  }

  private static generateGenericComplication(): string {
    return 'However, success will not come easily. Challenges and dangers lie ahead.';
  }

  private static generateQuestDescription(questType: string, difficulty: number): string {
    const baseDescriptions = {
      EXPLORATION: 'Venture into the unknown to uncover hidden secrets and forgotten treasures.',
      COMBAT: 'Face dangerous foes and overcome lethal challenges to prove your worth.',
      COLLECTION: 'Gather rare and valuable items from across the galaxy for a greater purpose.'
    };

    const baseDesc = baseDescriptions[questType as keyof typeof baseDescriptions] || 'Complete this challenging task to earn rewards.';
    const difficultyModifier = difficulty > 3 ? ' This will test your limits.' : difficulty > 1 ? ' Success will require skill and determination.' : '';

    return `${baseDesc}${difficultyModifier}`;
  }

  private static randomElement<T>(array: T[]): T {
    if (array.length === 0) {
      throw new Error('Cannot get random element from empty array');
    }
    return array[Math.floor(Math.random() * array.length)]!;
  }
}