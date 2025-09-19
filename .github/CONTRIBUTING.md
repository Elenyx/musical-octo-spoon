# Contributing to Nexium RPG

Thank you for your interest in contributing to **Nexium RPG**! This document provides guidelines and instructions for developers who want to contribute to this comprehensive Discord bot project.

## Table of Contents

- [Getting Started](#getting-started)
- [Development Setup](#development-setup)
- [Project Structure](#project-structure)
- [Development Guidelines](#development-guidelines)
- [Testing](#testing)
- [Submitting Changes](#submitting-changes)
- [Code of Conduct](#code-of-conduct)

## Getting Started

### Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher)
- **pnpm** (recommended package manager)
- **Docker** and Docker Compose
- **PostgreSQL** (for database)
- **Redis** (for caching and sessions)
- **Git**

### Quick Setup

1. **Fork and Clone the Repository**

   ```bash
   git clone https://github.com/your-username/nexium-rpg.git
   cd nexium-rpg
   ```

2. **Install Dependencies**

   ```bash
   pnpm install
   ```

3. **Set Up Environment**
   - Copy `.env.example` to `.env`
   - Fill in your Discord bot token, database credentials, etc.

4. **Set Up Database**

   ```bash
   # Generate Prisma client
   pnpm prisma generate

   # Run migrations
   pnpm prisma migrate dev

   # Seed initial data (optional)
   pnpm run seed-dev
   ```

5. **Start Development Environment**

   ```bash
   # Start all services with Docker
   docker-compose up -d

   # Start the bot
   pnpm run dev
   ```

## Development Setup

### Local Development

The project uses a microservices architecture with the following components:

- **Bot Service**: Main Discord bot logic
- **Database**: PostgreSQL with Prisma ORM
- **Cache**: Redis for session management and caching
- **Background Jobs**: For async processing

### Environment Configuration

Key environment variables:

```env
DISCORD_TOKEN=your_bot_token
DATABASE_URL=postgresql://user:pass@localhost:5432/nexium
REDIS_URL=redis://localhost:6379
NODE_ENV=development
```

### Running the Application

```bash
# Development mode
pnpm run dev

# Production build
pnpm run build

# Start production
pnpm run start
```

## Project Structure

The project follows a well-organized structure as detailed in `docs/README.md`. Key directories:

```text
/bot/src/
├── commands/          # Slash commands by category
├── components/        # Discord UI components
├── services/          # Core business logic
├── database/          # Database layer with Prisma
├── cache/             # Redis caching
├── utils/             # Utility functions
├── middleware/        # Request middleware
├── jobs/              # Background tasks
├── api/               # External API integrations
├── types/             # TypeScript definitions
└── events/            # Discord.js event handlers

/tests/                # Comprehensive test suites
/docs/                 # Documentation
/scripts/              # Automation scripts
/config/               # Configuration files
```

## Development Guidelines

### Code Style

- **TypeScript**: Strict mode enabled
- **ESLint**: Follow the configured rules
- **Prettier**: Automatic code formatting
- **Conventional Commits**: Use semantic commit messages

### Best Practices

1. **Type Safety**: Use TypeScript interfaces for all data structures
2. **Error Handling**: Implement proper error handling and logging
3. **Security**: Validate all user inputs and API calls
4. **Performance**: Use caching and optimize database queries
5. **Documentation**: Document complex logic and APIs

### Command Development

When adding new commands:

1. Create command file in appropriate category under `src/commands/`
2. Implement proper validation and error handling
3. Add corresponding UI components if needed
4. Write unit tests
5. Update documentation

### Database Changes

- Use Prisma migrations for schema changes
- Update corresponding TypeScript types
- Test migrations thoroughly
- Document breaking changes

## Testing

The project includes comprehensive testing:

```bash
# Run all tests
pnpm test

# Run unit tests
pnpm test:unit

# Run integration tests
pnpm test:integration

# Run E2E tests
pnpm test:e2e

# Run with coverage
pnpm test:coverage
```

### Test Structure

- **Unit Tests**: Test individual functions and modules
- **Integration Tests**: Test database and external API interactions
- **E2E Tests**: Test complete user workflows
- **Load Tests**: Test performance under load

### Writing Tests

- Use Jest as the testing framework
- Follow the existing test patterns
- Mock external dependencies
- Test both success and error cases

## Submitting Changes

### Pull Request Process

1. **Create a Feature Branch**

```bash
git checkout -b feature/your-feature-name
```

1. **Make Your Changes**
   - Follow the development guidelines
   - Write tests for new functionality
   - Update documentation as needed

1. **Run Quality Checks**

```bash
pnpm run lint
pnpm test
pnpm run build
```

1. **Commit Your Changes**

```bash
git add .
git commit -m "feat: add new exploration command"
```

1. **Push and Create PR**

```bash
git push origin feature/your-feature-name
```

Then create a pull request on GitHub### PR Requirements

- [ ] Tests pass
- [ ] Code is linted
- [ ] Documentation updated
- [ ] Breaking changes documented
- [ ] PR description includes:
  - What changes were made
  - Why they were needed
  - How to test the changes

### Review Process

- At least one maintainer review required
- CI/CD checks must pass
- Address review feedback
- Squash commits before merge

## Code of Conduct

This project follows a code of conduct to ensure a welcoming environment for all contributors. Please:

- Be respectful and inclusive
- Focus on constructive feedback
- Help newcomers learn and contribute
- Report any unacceptable behavior

## Additional Resources

- [Project README](docs/README.md) - Complete project overview
- [API Documentation](docs/api/) - Detailed API docs
- [Game Design Docs](docs/game-design/) - Mechanics and features
- [Deployment Guide](docs/deployment/) - Production deployment

## Getting Help

If you need help:

- Check existing issues and documentation
- Ask questions in discussions
- Reach out to maintainers
- Join our Discord community

Thank you for contributing to Nexium RPG! 🚀
