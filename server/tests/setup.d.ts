import 'jest';
declare global {
    var testUtils: {
        createMockInteraction: (type: 'button' | 'selectMenu', customId: string, values?: string[]) => any;
    };
}
//# sourceMappingURL=setup.d.ts.map