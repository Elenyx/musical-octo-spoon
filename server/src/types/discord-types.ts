// Extended Discord.js types and interfaces
// Custom types for Discord bot interactions

import {
  ChatInputCommandInteraction,
  ButtonInteraction,
  SelectMenuInteraction,
  ModalSubmitInteraction,
  User,
  Guild,
  GuildMember,
  Message,
  EmbedBuilder,
  ActionRowBuilder,
  ButtonBuilder,
  SelectMenuBuilder,
  ModalBuilder,
  TextInputBuilder,
} from 'discord.js';

// Extended interaction types with game context
export interface GameInteraction extends ChatInputCommandInteraction {
  gameUser?: import('./game-types').User;
  gameSession?: import('./game-types').GameSession;
}

export interface GameButtonInteraction extends ButtonInteraction {
  gameUser?: import('./game-types').User;
  customAction?: string;
  actionParams?: Record<string, any>;
}

export interface GameSelectInteraction extends SelectMenuInteraction {
  gameUser?: import('./game-types').User;
  selectionType?: string;
  selectedValues: string[];
}

export interface GameModalInteraction extends ModalSubmitInteraction {
  gameUser?: import('./game-types').User;
  modalType?: string;
  formData?: Record<string, string>;
}

// Command context types
export interface CommandContext {
  interaction: GameInteraction;
  user: import('./game-types').User;
  guild?: Guild;
  member?: GuildMember;
  isDM: boolean;
}

export interface ButtonContext {
  interaction: GameButtonInteraction;
  user: import('./game-types').User;
  action: string;
  params: Record<string, any>;
}

export interface ModalContext {
  interaction: GameModalInteraction;
  user: import('./game-types').User;
  modalType: string;
  data: Record<string, string>;
}

// UI Component types
export interface EmbedTemplate {
  title?: string;
  description?: string;
  color?: number;
  fields?: Array<{
    name: string;
    value: string;
    inline?: boolean;
  }>;
  footer?: {
    text: string;
    iconURL?: string;
  };
  thumbnail?: {
    url: string;
  };
  image?: {
    url: string;
  };
  author?: {
    name: string;
    iconURL?: string;
    url?: string;
  };
}

export interface ButtonTemplate {
  customId: string;
  label: string;
  style: 'Primary' | 'Secondary' | 'Success' | 'Danger' | 'Link';
  emoji?: string;
  disabled?: boolean;
  url?: string;
}

export interface SelectMenuTemplate {
  customId: string;
  placeholder: string;
  options: Array<{
    label: string;
    value: string;
    description?: string;
    emoji?: string;
    default?: boolean;
  }>;
  minValues?: number;
  maxValues?: number;
  disabled?: boolean;
}

export interface ModalTemplate {
  customId: string;
  title: string;
  components: TextInputTemplate[];
}

export interface TextInputTemplate {
  customId: string;
  label: string;
  style: 'Short' | 'Paragraph';
  placeholder?: string;
  value?: string;
  required?: boolean;
  minLength?: number;
  maxLength?: number;
}

// Response types
export interface CommandResponse {
  content?: string;
  embeds?: EmbedBuilder[];
  components?: ActionRowBuilder<ButtonBuilder | SelectMenuBuilder>[];
  ephemeral?: boolean;
  followUp?: boolean;
}

export interface ErrorResponse extends CommandResponse {
  error: true;
  errorType: 'user_error' | 'system_error' | 'permission_error' | 'cooldown_error';
  retryable?: boolean;
}

// Event types
export interface DiscordEvent<T = any> {
  name: string;
  once?: boolean;
  execute: (client: any, ...args: T[]) => Promise<void> | void;
}

export interface InteractionEvent {
  name: 'interactionCreate';
  execute: (interaction: GameInteraction | GameButtonInteraction | GameSelectInteraction | GameModalInteraction) => Promise<void>;
}

// Permission types
export interface PermissionCheck {
  userId: string;
  guildId?: string;
  requiredPermissions?: string[];
  requiredRoles?: string[];
  bypassRoles?: string[];
}

export interface PermissionResult {
  allowed: boolean;
  reason?: string;
  missingPermissions?: string[];
  missingRoles?: string[];
}

// Rate limiting types
export interface RateLimit {
  userId: string;
  command: string;
  windowMs: number;
  maxRequests: number;
  currentRequests: number;
  resetTime: Date;
  blocked: boolean;
}

export interface RateLimitResult {
  allowed: boolean;
  remainingRequests: number;
  resetTime: Date;
  cooldownMs?: number;
}

// Message types
export interface GameMessage extends Message {
  gameContext?: {
    user: import('./game-types').User;
    command?: string;
    args?: string[];
  };
}

// Guild types
export interface GameGuild extends Guild {
  gameSettings?: {
    enabled: boolean;
    prefix: string;
    logChannel?: string;
    adminRole?: string;
    moderatorRole?: string;
  };
}

export interface GameGuildMember extends GuildMember {
  gameUser?: import('./game-types').User;
  gameRoles?: string[];
}

// Bot configuration types
export interface BotConfig {
  token: string;
  clientId: string;
  guildId?: string;
  intents: string[];
  partials: string[];
  commandsPath: string;
  eventsPath: string;
  devServerId?: string;
}

export interface CommandConfig {
  name: string;
  description: string;
  category: string;
  cooldown?: number;
  permissions?: string[];
  roles?: string[];
  guildOnly?: boolean;
  dmOnly?: boolean;
  devOnly?: boolean;
  ephemeral?: boolean;
}

// Activity types
export interface BotActivity {
  name: string;
  type: 'PLAYING' | 'STREAMING' | 'LISTENING' | 'WATCHING' | 'COMPETING';
  url?: string;
  status: 'online' | 'idle' | 'dnd' | 'invisible';
}

// Webhook types
export interface WebhookMessage {
  content?: string;
  embeds?: EmbedBuilder[];
  username?: string;
  avatarURL?: string;
  components?: ActionRowBuilder<ButtonBuilder | SelectMenuBuilder>[];
  threadId?: string;
}

// Error handling types
export interface DiscordError {
  code: number;
  message: string;
  interaction?: GameInteraction;
  userId?: string;
  guildId?: string;
  command?: string;
  timestamp: Date;
  stack?: string;
}

export interface ErrorHandler {
  handleError: (error: DiscordError) => Promise<void>;
  logError: (error: DiscordError) => void;
  sendErrorResponse: (interaction: GameInteraction, error: DiscordError) => Promise<void>;
}