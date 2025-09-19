// Crafting recipe generation system
// Creates dynamic crafting combinations and recipes

export interface CraftingRecipe {
  id: string;
  name: string;
  ingredients: Array<{
    itemId: string;
    name: string;
    quantity: number;
    rarity: 'common' | 'uncommon' | 'rare' | 'epic';
  }>;
  output: {
    itemId: string;
    name: string;
    quantity: number;
    quality: 'basic' | 'improved' | 'superior' | 'masterwork';
  };
  craftingTime: number; // in seconds
  requiredLevel: number;
  successRate: number;
  category: 'weapons' | 'armor' | 'tools' | 'consumables' | 'components';
}

export class RecipeGenerator {
  private static readonly MATERIALS = {
    common: ['Iron', 'Copper', 'Carbon', 'Silicon', 'Plastic'],
    uncommon: ['Titanium', 'Gold', 'Silver', 'Crystal', 'Plasma'],
    rare: ['Nexium', 'Quantum', 'Void', 'Stellar', 'Ancient'],
    epic: ['Divine', 'Legendary', 'Mythical', 'Celestial', 'Eternal']
  };

  private static readonly COMPONENTS = {
    weapons: ['Blade', 'Emitter', 'Core', 'Array', 'Matrix'],
    armor: ['Plate', 'Shield', 'Field', 'Armor', 'Barrier'],
    tools: ['Tool', 'Device', 'Scanner', 'Probe', 'Analyzer'],
    consumables: ['Cell', 'Capsule', 'Charge', 'Boost', 'Stimulant'],
    components: ['Module', 'Circuit', 'Engine', 'Reactor', 'Amplifier']
  };

  static generateWeaponRecipe(level: number): CraftingRecipe {
    const rarity = this.getRarityForLevel(level);
    const materials = this.MATERIALS[rarity];
    const components = this.COMPONENTS.weapons;

    const material1 = this.randomElement(materials);
    const material2 = this.randomElement(materials.filter(m => m !== material1));
    const component = this.randomElement(components);

    const recipeName = `${material1} ${component}`;

    return {
      id: `weapon_${rarity}_${Date.now()}`,
      name: recipeName,
      ingredients: [
        {
          itemId: `mat_${material1.toLowerCase()}`,
          name: material1,
          quantity: 2,
          rarity
        },
        {
          itemId: `mat_${material2.toLowerCase()}`,
          name: material2,
          quantity: 1,
          rarity: this.getLowerRarity(rarity)
        }
      ],
      output: {
        itemId: `weapon_${recipeName.toLowerCase().replace(' ', '_')}`,
        name: recipeName,
        quantity: 1,
        quality: this.getQualityForLevel(level)
      },
      craftingTime: 300, // 5 minutes
      requiredLevel: level,
      successRate: this.getSuccessRate(level),
      category: 'weapons'
    };
  }

  static generateToolRecipe(level: number): CraftingRecipe {
    const rarity = this.getRarityForLevel(level);
    const materials = this.MATERIALS[rarity];
    const components = this.COMPONENTS.tools;

    const material = this.randomElement(materials);
    const component = this.randomElement(components);

    const recipeName = `${component} ${material}`;

    return {
      id: `tool_${rarity}_${Date.now()}`,
      name: recipeName,
      ingredients: [
        {
          itemId: `mat_${material.toLowerCase()}`,
          name: material,
          quantity: 3,
          rarity
        }
      ],
      output: {
        itemId: `tool_${recipeName.toLowerCase().replace(' ', '_')}`,
        name: recipeName,
        quantity: 1,
        quality: this.getQualityForLevel(level)
      },
      craftingTime: 180, // 3 minutes
      requiredLevel: level,
      successRate: this.getSuccessRate(level),
      category: 'tools'
    };
  }

  private static getRarityForLevel(level: number): keyof typeof this.MATERIALS {
    if (level < 10) return 'common';
    if (level < 25) return 'uncommon';
    if (level < 50) return 'rare';
    return 'epic';
  }

  private static getLowerRarity(rarity: keyof typeof this.MATERIALS): keyof typeof this.MATERIALS {
    const rarities: (keyof typeof this.MATERIALS)[] = ['common', 'uncommon', 'rare', 'epic'];
    const currentIndex = rarities.indexOf(rarity);
    if (currentIndex === -1) return 'common'; // fallback
    const lowerIndex = Math.max(0, currentIndex - 1);
    return rarities[lowerIndex]!;
  }

  private static getQualityForLevel(level: number): 'basic' | 'improved' | 'superior' | 'masterwork' {
    if (level < 15) return 'basic';
    if (level < 30) return 'improved';
    if (level < 50) return 'superior';
    return 'masterwork';
  }

  private static getSuccessRate(level: number): number {
    return Math.min(0.95, 0.7 + (level * 0.01));
  }

  private static randomElement<T>(array: T[]): T {
    if (array.length === 0) {
      throw new Error('Cannot get random element from empty array');
    }
    return array[Math.floor(Math.random() * array.length)]!;
  }
}