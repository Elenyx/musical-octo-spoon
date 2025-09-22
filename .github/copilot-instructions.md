# Nexium RPG - AI Development Guidelines

## Project Overview
**Nexium RPG** is a comprehensive Discord bot implementing a space-exploration RPG economy system. Built with Node.js, TypeScript, and microservices architecture using Discord.js, Prisma (PostgreSQL), and Redis.

## Always Refer To
- "C:\Users\lauri\AppData\Roaming\Code\User\prompts\Markdown101.instructions.md"
- "C:\Users\lauri\AppData\Roaming\Code\User\prompts\DiscordComponentsV2.instructions.md"
- "C:\Users\lauri\AppData\Roaming\Code\User\prompts\CopilotANDPowerShell.md"
- `server/docs/MarkdownText101.md` for Markdown syntax
- `server/docs/PROFILE_STYLE.md` for embed styling
- `docs/README.md` for feature overviews

## Architecture Patterns

### Microservices Structure
- **Service Boundaries**: Commands → Services → Database/Cache layers
- **Event-Driven**: Use Redis Pub/Sub for cross-service communication
- **CQRS Pattern**: Separate read/write operations for performance

### Key Directories (when implemented)
```
src/
├── commands/     # Slash commands by category (exploration/, economy/, combat/)
├── services/     # Business logic (universe-generator, market-engine, battle-simulator)
├── database/     # Prisma models and repositories
├── cache/        # Redis caching (rate-limiter, session-manager)
├── components/   # Discord UI (buttons, modals, embeds)
├── utils/        # formatters/, validators/, generators/
├── middleware/   # auth-middleware, cooldown-middleware
├── jobs/         # Background tasks (daily-reset, market-update)
└── types/        # game-types.ts, discord-types.ts
```

## Development Workflow

### Essential Commands
```bash
# Setup
pnpm install
pnpm prisma generate && pnpm prisma migrate dev

# Development
pnpm run dev          # Start with hot reload
docker-compose up -d  # Start PostgreSQL + Redis

# Quality Checks
pnpm run lint         # ESLint + Prettier
pnpm test            # Jest test suites
pnpm run build       # TypeScript compilation

# Database
pnpm prisma studio   # Database GUI
pnpm run seed-dev    # Populate test data
```

### Environment Setup
```env
DISCORD_TOKEN=your_bot_token
DATABASE_URL=postgresql://user:pass@localhost:5432/nexium
REDIS_URL=redis://localhost:6379
NODE_ENV=development
```

## Code Patterns & Conventions

### Command Structure
```typescript
// src/commands/exploration/explore.ts
export const exploreCommand = {
  data: new SlashCommandBuilder()
    .setName('explore')
    .setDescription('Explore the galaxy'),

  async execute(interaction: ChatInputCommandInteraction) {
    // Use service layer, not direct database calls
    const result = await explorationService.exploreSector(
      interaction.user.id
    );
    // Return formatted embed with action buttons
  }
};
```

### Service Layer Pattern
```typescript
// src/services/exploration/universe-generator.ts
export class UniverseGenerator {
  async generateSector(userId: string): Promise<Sector> {
    // Business logic here
    // Use repositories for data access
    // Cache frequently accessed data
  }
}
```

### Error Handling
```typescript
try {
  const result = await someAsyncOperation();
} catch (error) {
  logger.error('Operation failed', { error, userId });
  await interaction.reply({
    content: '❌ Something went wrong. Please try again.',
    ephemeral: true
  });
}
```

### Database Patterns
- **Prisma ORM**: Use for all database operations
- **Migrations**: Always create migrations for schema changes
- **Repositories**: Abstract database logic into repository classes
- **Transactions**: Use for multi-table operations

### Caching Strategy
```typescript
// Cache user session data
await redis.setex(`user:${userId}:session`, 3600, sessionData);

// Cache market prices (short TTL)
await redis.setex(`market:prices`, 300, priceData);
```

## Discord Integration Patterns

### Component Interactions
```typescript
// Handle button clicks
client.on('interactionCreate', async (interaction) => {
  if (interaction.isButton()) {
    const [action, param] = interaction.customId.split(':');

    switch (action) {
      case 'explore_planet':
        await handlePlanetExploration(interaction, param);
        break;
    }
  }
});
```

### Embed Patterns
```typescript
const embed = new EmbedBuilder()
  .setTitle('🌌 Sector Exploration')
  .setDescription('Your sensors detect multiple signatures...')
  .addFields([
    { name: '⛽ Fuel', value: `${fuel}/100`, inline: true },
    { name: '💎 Rewards', value: expectedRewards, inline: true }
  ])
  .setFooter({ text: 'Choose your next action carefully...' });
```

## Testing Patterns

### Unit Test Structure
```typescript
// tests/unit/services/exploration-service.test.ts
describe('ExplorationService', () => {
  let service: ExplorationService;
  let mockRepository: jest.Mocked<ExplorationRepository>;

  beforeEach(() => {
    mockRepository = createMockRepository();
    service = new ExplorationService(mockRepository);
  });

  it('should generate valid sector data', async () => {
    const result = await service.exploreSector('user123');
    expect(result).toHaveProperty('id');
    expect(result.resources).toBeDefined();
  });
});
```

### Integration Test Pattern
```typescript
// tests/integration/database/user-repository.test.ts
describe('UserRepository Integration', () => {
  let prisma: PrismaClient;

  beforeAll(async () => {
    prisma = new PrismaClient();
  });

  it('should create and retrieve user', async () => {
    const user = await prisma.user.create({ data: testUserData });
    const retrieved = await prisma.user.findUnique({
      where: { id: user.id }
    });
    expect(retrieved?.id).toBe(user.id);
  });
});
```

## Performance Considerations

### Rate Limiting
- **Command Cooldowns**: 5-30 seconds between commands
- **API Limits**: Respect Discord's rate limits (50 requests/5s globally)
- **Cache TTL**: 5-15 minutes for user data, 1-5 minutes for dynamic content

### Database Optimization
- **Indexes**: Add for frequently queried fields
- **Connection Pooling**: Use Prisma's built-in pooling
- **Query Batching**: Combine multiple queries when possible
- **Read Replicas**: Consider for high-traffic operations

## Security Patterns

### Input Validation
```typescript
// Use middleware for all user inputs
const validatedData = await inputValidator.validateExploreCommand(
  interaction.options.getString('sector')
);
```

### Authentication
- **Discord OAuth**: Use for user identification
- **Session Management**: Redis-based sessions with TTL
- **Permission Checks**: Validate user permissions before actions

## Deployment Patterns

### Docker Setup
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN pnpm install --production
COPY . .
RUN pnpm run build
EXPOSE 3000
CMD ["pnpm", "run", "start"]
```

### Environment Separation
- **Development**: Local Docker setup
- **Staging**: Mirror production environment
- **Production**: Kubernetes with health checks

## Key Files to Reference

- `docs/README.md`: Complete feature overview and architecture
- `.github/CONTRIBUTING.md`: Development setup and guidelines
- `src/types/game-types.ts`: Core data structures
- `src/services/*/index.ts`: Service boundaries and APIs
- `prisma/schema.prisma`: Database schema and relationships

## Common Pitfalls to Avoid

1. **Direct Database Calls**: Always use service → repository pattern
2. **Missing Error Handling**: All async operations need try/catch
3. **Uncached Data**: Cache frequently accessed data (user stats, market prices)
4. **Large Embeds**: Keep under Discord's 6000 character limit
5. **Blocking Operations**: Use background jobs for heavy processing
6. **Missing Migrations**: Always create Prisma migrations for schema changes