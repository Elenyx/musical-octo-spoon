// Economy services index
// Central export for all economy-related services

export { MarketEngine, type MarketTransaction, type MarketAnalytics } from './market-engine';
export { ShopManager, type ShopItem, type ShopItemWithPricing, type Shop, type ShopTransaction } from './shop-manager';
export { TradeValidator, type TradeValidationResult, type TradeRequest, type RateLimitInfo } from './trade-validator';