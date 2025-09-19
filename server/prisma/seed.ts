// Database seed file
// Populates initial data for development and testing

import { PrismaClient } from '@prisma/client';
import { SeedData } from '../src/types/database-types';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Starting database seeding...');

  // Sample users
  const users = [
    {
      discordId: '123456789012345678', // Replace with actual Discord ID for testing
      username: 'TestUser1',
      credits: 5000,
      experience: 1500,
      level: 3,
      energy: 80,
      maxEnergy: 100,
      fuel: 75,
      maxFuel: 100,
    },
    {
      discordId: '234567890123456789', // Replace with actual Discord ID for testing
      username: 'TestUser2',
      credits: 2500,
      experience: 750,
      level: 2,
      energy: 90,
      maxEnergy: 100,
      fuel: 85,
      maxFuel: 100,
    }
  ];

  // Sample ships
  const ships = [
    {
      userId: '', // Will be set after user creation
      name: 'Stellar Explorer',
      type: 'SCOUT' as const,
      level: 2,
      experience: 500,
      health: 100,
      maxHealth: 100,
      fuel: 80,
      maxFuel: 100,
      cargoCapacity: 50,
      currentCargo: 0,
    },
    {
      userId: '', // Will be set after user creation
      name: 'Cargo Hauler',
      type: 'FREIGHTER' as const,
      level: 1,
      experience: 200,
      health: 120,
      maxHealth: 120,
      fuel: 90,
      maxFuel: 100,
      cargoCapacity: 100,
      currentCargo: 0,
    }
  ];

  // Sample sectors
  const sectors = [
    {
      name: 'Alpha Centauri System',
      coordinates: { x: 0, y: 0, z: 0 },
      type: 'PLANETARY_SYSTEM' as const,
      dangerLevel: 2,
      resources: {
        minerals: 85,
        energy: 60,
        rareElements: 25
      },
      creatures: [],
      discoveredBy: '', // Will be set after user creation
    },
    {
      name: 'Nebula Outpost',
      coordinates: { x: 10, y: 5, z: 2 },
      type: 'SPACE_STATION' as const,
      dangerLevel: 4,
      resources: {
        minerals: 45,
        energy: 90,
        rareElements: 70
      },
      creatures: [],
    }
  ];

  // Sample items
  const items = [
    {
      userId: '', // Will be set after user creation
      itemId: 'titanium_ore_001',
      name: 'Titanium Ore',
      type: 'RESOURCE' as const,
      quantity: 25,
      quality: 'COMMON' as const,
    },
    {
      userId: '', // Will be set after user creation
      itemId: 'energy_cell_001',
      name: 'Energy Cell',
      type: 'CONSUMABLE' as const,
      quantity: 10,
      quality: 'UNCOMMON' as const,
    }
  ];

  try {
    // Create users first
    console.log('📝 Creating users...');
    const createdUsers = [];
    for (const userData of users) {
      const user = await prisma.user.create({
        data: userData
      });
      createdUsers.push(user);
      console.log(`✅ Created user: ${user.username}`);
    }

    // Create ships
    console.log('🚀 Creating ships...');
    for (let i = 0; i < ships.length; i++) {
      const shipData = ships[i];
      const user = createdUsers[i % createdUsers.length]; // Assign ships to users in round-robin

      if (!user || !shipData) {
        console.log(`❌ Missing data for ship creation`);
        continue;
      }

      const ship = await prisma.ship.create({
        data: {
          userId: user.id,
          name: shipData.name,
          type: shipData.type,
          level: shipData.level,
          experience: shipData.experience,
          health: shipData.health,
          maxHealth: shipData.maxHealth,
          fuel: shipData.fuel,
          maxFuel: shipData.maxFuel,
          cargoCapacity: shipData.cargoCapacity,
          currentCargo: shipData.currentCargo,
        }
      });
      console.log(`✅ Created ship: ${ship.name} for ${user.username}`);
    }

    // Create sectors
    console.log('🌌 Creating sectors...');
    for (const sectorData of sectors) {
      const sector = await prisma.sector.create({
        data: sectorData
      });
      console.log(`✅ Created sector: ${sector.name}`);
    }

    // Create items
    console.log('📦 Creating items...');
    for (let i = 0; i < items.length; i++) {
      const itemData = items[i];
      const user = createdUsers[i % createdUsers.length]; // Assign items to users in round-robin

      if (!user || !itemData) {
        console.log(`❌ Missing data for item creation`);
        continue;
      }

      const item = await prisma.inventoryItem.create({
        data: {
          userId: user.id,
          itemId: itemData.itemId,
          name: itemData.name,
          type: itemData.type,
          quantity: itemData.quantity,
          quality: itemData.quality,
        }
      });
      console.log(`✅ Created item: ${item.name} for ${user.username}`);
    }

    console.log('🎉 Database seeding completed successfully!');

  } catch (error) {
    console.error('❌ Error during seeding:', error);
    throw error;
  }
}

main()
  .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });