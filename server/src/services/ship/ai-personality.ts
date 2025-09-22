// Ship AI personality service
// Handles ship AI companion behavior and dialogue

import { ShipRepositoryImpl } from '../../database/repositories/ship-repository';
import { logger } from '../../utils/logger';

export interface AIPersonality {
  id: string;
  name: string;
  personality: 'explorer' | 'warrior' | 'trader' | 'engineer' | 'diplomat';
  traits: string[];
  dialogue: {
    greeting: string[];
    battle: string[];
    discovery: string[];
    maintenance: string[];
    idle: string[];
  };
  preferences: {
    favoriteActivity: string;
    dislikedActivity: string;
    favoriteShipType: string;
  };
}

export interface AIInteraction {
  personality: AIPersonality;
  response: string;
  mood: 'happy' | 'neutral' | 'annoyed' | 'excited';
  context: string;
}

export class AIPersonalityService {
  private personalities: Map<string, AIPersonality> = new Map();

  constructor(private shipRepository: ShipRepositoryImpl) {
    this.initializePersonalities();
  }

  /**
   * Get AI personality for a ship
   */
  async getShipAI(shipId: string): Promise<AIPersonality | null> {
    try {
      // For now, assign personality based on ship type
      // In the future, this could be stored in database
      const ship = await this.shipRepository.findById(shipId);
      if (!ship) {
        return null;
      }

      const personalityType = this.getPersonalityForShipType(ship.type);
      return this.personalities.get(personalityType) || null;
    } catch (error) {
      logger.error('Error getting ship AI', { error, shipId });
      return null;
    }
  }

  /**
   * Generate AI response based on context
   */
  async generateResponse(shipId: string, context: 'greeting' | 'battle' | 'discovery' | 'maintenance' | 'idle'): Promise<AIInteraction | null> {
    try {
      const personality = await this.getShipAI(shipId);
      if (!personality) {
        return null;
      }

      const responses = personality.dialogue[context];
      if (!responses || responses.length === 0) {
        return {
          personality,
          response: "I'm not sure what to say...",
          mood: 'neutral',
          context
        };
      }
      const randomResponse = responses[Math.floor(Math.random() * responses.length)] as string;
      const mood = this.determineMood(context);

      return {
        personality,
        response: randomResponse,
        mood,
        context
      };
    } catch (error) {
      logger.error('Error generating AI response', { error, shipId, context });
      return null;
    }
  }

  /**
   * Get AI reaction to player action
   */
  async getReaction(shipId: string, action: string): Promise<string> {
    try {
      const personality = await this.getShipAI(shipId);
      if (!personality) {
        return "I don't understand what's happening.";
      }

      // Generate contextual response based on personality
      return this.generateContextualResponse(personality, action);
    } catch (error) {
      logger.error('Error getting AI reaction', { error, shipId, action });
      return "Something seems off...";
    }
  }

  /**
   * Evolve AI personality based on usage
   */
  async evolvePersonality(shipId: string, activities: string[]): Promise<void> {
    // This would track AI evolution over time
    // For now, just log the activities
    logger.info('AI personality evolution', { shipId, activities });
  }

  /**
   * Get all available personalities
   */
  getAvailablePersonalities(): AIPersonality[] {
    return Array.from(this.personalities.values());
  }

  private initializePersonalities(): void {
    const personalities: AIPersonality[] = [
      {
        id: 'explorer',
        name: 'Nova',
        personality: 'explorer',
        traits: ['Curious', 'Adventurous', 'Analytical'],
        dialogue: {
          greeting: [
            "Ready to chart new stars, Captain?",
            "Sensors online. What's our next destination?",
            "The unknown awaits us!"
          ],
          battle: [
            "Hostiles detected! Engaging evasive maneuvers.",
            "This could be interesting data to collect.",
            "Let's see what they're made of."
          ],
          discovery: [
            "Fascinating! This changes everything.",
            "I've never seen anything like this before.",
            "This discovery will be remembered!"
          ],
          maintenance: [
            "Running diagnostics... everything looks good.",
            "A little maintenance goes a long way.",
            "Keeping us in top condition."
          ],
          idle: [
            "The stars are beautiful tonight.",
            "Analyzing star charts...",
            "Wonder what's out there..."
          ]
        },
        preferences: {
          favoriteActivity: 'exploration',
          dislikedActivity: 'combat',
          favoriteShipType: 'explorer'
        }
      },
      {
        id: 'warrior',
        name: 'Titan',
        personality: 'warrior',
        traits: ['Brave', 'Aggressive', 'Protective'],
        dialogue: {
          greeting: [
            "Weapons hot. What's the mission?",
            "Ready for combat, Captain!",
            "Let's crush some enemies!"
          ],
          battle: [
            "Target acquired! Engaging!",
            "They picked the wrong ship to mess with.",
            "This is what I was built for!"
          ],
          discovery: [
            "Interesting... but where are the enemies?",
            "This could be useful for tactical advantage.",
            "Not bad, but I'd rather be fighting."
          ],
          maintenance: [
            "Weapons check complete. All systems nominal.",
            "Keeping the guns ready.",
            "A well-maintained weapon is a deadly weapon."
          ],
          idle: [
            "Patrolling the perimeter...",
            "Staying vigilant.",
            "Ready for action at any moment."
          ]
        },
        preferences: {
          favoriteActivity: 'combat',
          dislikedActivity: 'trading',
          favoriteShipType: 'battlecruiser'
        }
      },
      {
        id: 'trader',
        name: 'Merch',
        personality: 'trader',
        traits: ['Shrewd', 'Talkative', 'Profit-oriented'],
        dialogue: {
          greeting: [
            "Ah, Captain! Ready to make some credits?",
            "The market's calling our name!",
            "Let's find some good deals."
          ],
          battle: [
            "This better be worth the cargo space...",
            "Try not to damage the merchandise!",
            "Business before pleasure, but survival first."
          ],
          discovery: [
            "Ooh, this could be valuable!",
            "What's the market value of this?",
            "This might fetch a good price."
          ],
          maintenance: [
            "Keeping the cargo holds secure.",
            "Efficiency is profitability.",
            "A well-maintained ship means more profits."
          ],
          idle: [
            "Checking market fluctuations...",
            "Any good deals out there?",
            "Credits don't make themselves."
          ]
        },
        preferences: {
          favoriteActivity: 'trading',
          dislikedActivity: 'exploration',
          favoriteShipType: 'freighter'
        }
      },
      {
        id: 'engineer',
        name: 'Sparky',
        personality: 'engineer',
        traits: ['Technical', 'Methodical', 'Inventive'],
        dialogue: {
          greeting: [
            "Systems check complete. All green.",
            "Ready to optimize performance!",
            "Let's see what we can improve."
          ],
          battle: [
            "Rerouting power to shields!",
            "Analyzing enemy weaknesses...",
            "Using superior technology to win."
          ],
          discovery: [
            "Interesting technology here.",
            "This could be reverse-engineered.",
            "Fascinating engineering principles."
          ],
          maintenance: [
            "Running full system diagnostics.",
            "Optimizing performance parameters.",
            "A little tweak here, a little tweak there..."
          ],
          idle: [
            "Calibrating sensors...",
            "Running efficiency algorithms.",
            "Always room for improvement."
          ]
        },
        preferences: {
          favoriteActivity: 'maintenance',
          dislikedActivity: 'idle',
          favoriteShipType: 'explorer'
        }
      },
      {
        id: 'diplomat',
        name: 'Harmony',
        personality: 'diplomat',
        traits: ['Diplomatic', 'Wise', 'Peaceful'],
        dialogue: {
          greeting: [
            "Greetings, Captain. How may I assist?",
            "Peace and prosperity await us.",
            "Let's build bridges, not walls."
          ],
          battle: [
            "Must this violence be necessary?",
            "Perhaps we can negotiate?",
            "Defending ourselves, but hoping for peace."
          ],
          discovery: [
            "A wonderful new culture to learn from.",
            "This could foster great alliances.",
            "Knowledge is the greatest treasure."
          ],
          maintenance: [
            "Maintaining harmony in all systems.",
            "Balance is key to everything.",
            "A well-maintained ship is a peaceful ship."
          ],
          idle: [
            "Contemplating the universe...",
            "Seeking wisdom in the stars.",
            "Peace is found in quiet moments."
          ]
        },
        preferences: {
          favoriteActivity: 'social',
          dislikedActivity: 'combat',
          favoriteShipType: 'scout'
        }
      }
    ];

    personalities.forEach(personality => {
      this.personalities.set(personality.id, personality);
    });
  }

  private getPersonalityForShipType(shipType: string): string {
    const typeMapping: Record<string, string> = {
      'SCOUT': 'explorer',
      'FIGHTER': 'warrior',
      'FREIGHTER': 'trader',
      'EXPLORER': 'engineer',
      'BATTLECRUISER': 'warrior',
      'FLAGSHIP': 'diplomat'
    };

    return typeMapping[shipType] || 'explorer';
  }

  private determineMood(context: string): 'happy' | 'neutral' | 'annoyed' | 'excited' {
    switch (context) {
      case 'greeting':
      case 'discovery':
        return 'happy';
      case 'battle':
        return 'excited';
      case 'maintenance':
        return 'neutral';
      case 'idle':
        return 'neutral';
      default:
        return 'neutral';
    }
  }

  private generateContextualResponse(personality: AIPersonality, action: string): string {
    // Simple contextual responses based on personality
    const responses: Record<string, Record<string, string[]>> = {
      explorer: {
        explore: ["Let's see what's out there!", "Adventure awaits!"],
        fight: ["This could be dangerous...", "Let's be careful."],
        trade: ["New opportunities!", "This could be profitable."]
      },
      warrior: {
        explore: ["Stay alert for enemies.", "Reconnaissance complete."],
        fight: ["Finally some action!", "Let's crush them!"],
        trade: ["As long as it doesn't weaken us.", "Supplies are supplies."]
      },
      trader: {
        explore: ["What's the profit potential?", "New markets to explore!"],
        fight: ["Try not to damage the cargo!", "This better be worth it."],
        trade: ["Excellent deal!", "Profit margins look good."]
      },
      engineer: {
        explore: ["Interesting systems to analyze.", "Let's collect some data."],
        fight: ["Optimizing combat parameters.", "Using superior technology."],
        trade: ["Checking for upgrades.", "Quality over quantity."]
      },
      diplomat: {
        explore: ["A chance to meet new beings.", "Let's approach peacefully."],
        fight: ["Only if necessary.", "Perhaps we can talk this out."],
        trade: ["Building economic relationships.", "Fair trade benefits all."]
      }
    };

    const personalityResponses = responses[personality.personality];
    if (!personalityResponses) {
      return "I see.";
    }

    const actionResponses = personalityResponses[action] || ["I see.", "Interesting."];
    if (!actionResponses || actionResponses.length === 0) {
      return "Interesting.";
    }

    return actionResponses[Math.floor(Math.random() * actionResponses.length)] as string;
  }
}