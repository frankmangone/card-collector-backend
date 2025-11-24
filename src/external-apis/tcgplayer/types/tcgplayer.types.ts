/**
 * TCGPlayer API Request/Response Types
 * Mirrors the actual TCGPlayer search API schema
 */

export interface TCGPlayerSearchRequest {
  algorithm: string;
  from: number;
  size: number;
  filters: {
    term: Record<string, unknown>;
    range: Record<string, unknown>;
    match: Record<string, unknown>;
  };
  context: {
    cart: Record<string, unknown>;
    shippingCountry: string;
    userProfile: Record<string, unknown>;
  };
  listingSearch: {
    context: {
      cart: Record<string, unknown>;
    };
    filters: {
      term: {
        sellerStatus: string;
        channelId: number;
        language: string[];
      };
      range: {
        quantity: {
          gte: number;
        };
      };
      excludes: {
        channelExclusion: number;
      };
    };
  };
  settings: {
    useFuzzySearch: boolean;
    didYouMean: Record<string, unknown>;
  };
  sort: Record<string, unknown>;
}

export interface TCGPlayerCustomAttributes {
  description?: string;
  attribute?: string[];
  detailNote?: string;
  color?: string[];
  releaseDate?: string;
  number?: string;
  cardType?: string[];
  rarityDbName?: string;
  life?: string | null;
  counter?: string | null;
  power?: string;
  flavorText?: string | null;
  cost?: string | null;
  subtypes?: string[];
}

export interface TCGPlayerProduct {
  listings: Array<Record<string, unknown>>;
  shippingCategoryId: number;
  duplicate: boolean;
  productLineUrlName: string;
  productUrlName: string;
  productTypeId: number;
  rarityName?: string;
  sealed: boolean;
  marketPrice?: number;
  customAttributes: TCGPlayerCustomAttributes;
  lowestPriceWithShipping?: number;
  productName: string;
  setId: number;
  productId: number;
  medianPrice?: number;
  score: number;
  setName: string;
  foilOnly: boolean;
  setUrlName: string;
  sellerListable: boolean;
  totalListings: number;
  productLineId: number;
  productStatusId: number;
  productLineName: string;
  maxFulfillableQuantity: number;
  lowestPrice?: number;
}

export interface TCGPlayerAggregation {
  urlValue: string;
  isActive: boolean;
  value: string;
  count: number;
}

export interface TCGPlayerAggregations {
  setName?: TCGPlayerAggregation[];
  productTypeName?: TCGPlayerAggregation[];
  productLineName?: TCGPlayerAggregation[];
  [key: string]: TCGPlayerAggregation[] | undefined;
}

export interface TCGPlayerSearchResult {
  aggregations: TCGPlayerAggregations;
  results: TCGPlayerProduct[];
}

export interface TCGPlayerSearchResponse {
  errors: string[];
  results: TCGPlayerSearchResult[];
}

/**
 * TCGPlayer image URLs in multiple sizes
 * Actual format: https://tcgplayer-cdn.tcgplayer.com/product/{productId}_in_{width}x{height}.jpg
 */
export interface TCGPlayerImageUrls {
  thumbnail: string; // 200x200
  medium: string; // 400x400
  large: string; // 1000x1000
  original: string; // Full size 1800x1800
}
