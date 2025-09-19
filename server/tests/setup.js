"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
require("jest");
jest.mock('discord.js', () => ({
    EmbedBuilder: jest.fn().mockImplementation(() => ({
        setTitle: jest.fn().mockReturnThis(),
        setDescription: jest.fn().mockReturnThis(),
        setColor: jest.fn().mockReturnThis(),
        setFooter: jest.fn().mockReturnThis(),
        addFields: jest.fn().mockReturnThis(),
        setTimestamp: jest.fn().mockReturnThis(),
    })),
    ActionRowBuilder: jest.fn().mockImplementation(() => ({
        addComponents: jest.fn().mockReturnThis(),
    })),
    ButtonBuilder: jest.fn().mockImplementation(() => ({
        setCustomId: jest.fn().mockReturnThis(),
        setLabel: jest.fn().mockReturnThis(),
        setStyle: jest.fn().mockReturnThis(),
        setEmoji: jest.fn().mockReturnThis(),
    })),
    StringSelectMenuBuilder: jest.fn().mockImplementation(() => ({
        setCustomId: jest.fn().mockReturnThis(),
        setPlaceholder: jest.fn().mockReturnThis(),
        addOptions: jest.fn().mockReturnThis(),
    })),
    ButtonStyle: {
        Primary: 1,
        Secondary: 2,
        Success: 3,
        Danger: 4,
        Link: 5,
    },
}));
jest.mock('../src/utils/logger', () => ({
    logger: {
        info: jest.fn(),
        error: jest.fn(),
        warn: jest.fn(),
        debug: jest.fn(),
    },
}));
jest.mock('../src/database/client', () => ({
    default: jest.fn(),
}));
global.testUtils = {
    createMockInteraction: (type, customId, values) => ({
        customId,
        values: values || [],
        user: { id: '123456789', tag: 'TestUser#1234' },
        reply: jest.fn(),
        deferReply: jest.fn(),
        followUp: jest.fn(),
        editReply: jest.fn(),
        isButton: () => type === 'button',
        isSelectMenu: () => type === 'selectMenu',
        isRepliable: () => true,
        replied: false,
        deferred: false,
    }),
};
//# sourceMappingURL=setup.js.map