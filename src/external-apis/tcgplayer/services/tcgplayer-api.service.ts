import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import { CardDefinition, GameType } from '../../../cards/entities/card-definition.entity';
import {
  TCGPlayerSearchRequest,
  TCGPlayerSearchResponse,
  TCGPlayerProduct,
} from '../types/tcgplayer.types';

/**
 * TCGPlayer API Service
 * Wraps HTTP calls to TCGPlayer search API
 * Handles authentication, error handling, and response normalization
 */
@Injectable()
export class TCGPlayerApiService {
  private readonly logger = new Logger(TCGPlayerApiService.name);
  private readonly baseUrl: string;
  private readonly enabled: boolean;
  private readonly timeout: number;

  constructor(
    private httpService: HttpService,
    private configService: ConfigService,
  ) {
    this.baseUrl = this.configService.get<string>(
      'TCGPLAYER_API_URL',
      'https://mp-search-api.tcgplayer.com/v1',
    );
    this.enabled = this.configService.get<boolean>('TCGPLAYER_API_ENABLED', true);
    this.timeout = this.configService.get<number>('TCGPLAYER_API_TIMEOUT', 10000);
  }

  /**
   * Search for cards on TCGPlayer
   * @param query Search query string (card name, number, etc.)
   * @param game Game type for the cards (determines which API/format to use)
   * @param options Additional search options
   * @returns Array of CardDefinition entities ready for database persistence
   */
  async searchCards(
    query: string,
    game: GameType = GameType.ONEPIECE,
    options?: Partial<TCGPlayerSearchRequest>,
  ): Promise<Partial<CardDefinition>[]> {
    if (!this.enabled) {
      this.logger.warn('TCGPlayer API is disabled');
      return [];
    }

    try {
      // Build the request body according to TCGPlayer API spec
      const request: TCGPlayerSearchRequest = {
        algorithm: 'sales_dismax',
        from: 0,
        size: 24,
        filters: {
          term: {},
          range: {},
          match: {},
        },
        context: {
          cart: {},
          shippingCountry: 'UV',
          userProfile: {},
        },
        listingSearch: {
          context: {
            cart: {},
          },
          filters: {
            term: {
              sellerStatus: 'Live',
              channelId: 0,
              language: ['English'],
            },
            range: {
              quantity: {
                gte: 1,
              },
            },
            excludes: {
              channelExclusion: 0,
            },
          },
        },
        settings: {
          useFuzzySearch: true,
          didYouMean: {},
        },
        sort: {},
        ...options,
      };

      this.logger.debug(`Searching TCGPlayer for: ${query}`);

      // Query parameters go in the URL
      const params = new URLSearchParams({
        q: query,
        isList: 'false',
        mpfev: '4528',
      });

      const response = await firstValueFrom(
        this.httpService.post<TCGPlayerSearchResponse>(
          `${this.baseUrl}/search/request?${params.toString()}`,
          request,
          {
            timeout: this.timeout,
            headers: {
              'Content-Type': 'application/json',
              'User-Agent': 'OPTCG-Backend/1.0',
            },
          },
        ),
      );

      if (response.data.errors && response.data.errors.length > 0) {
        this.logger.warn(`TCGPlayer API returned errors: ${response.data.errors.join(', ')}`);
        return [];
      }

      // Flatten results and normalize
      const cards: Partial<CardDefinition>[] = [];

      if (response.data.results && response.data.results.length > 0) {
        const searchResult = response.data.results[0];
        if (searchResult.results && Array.isArray(searchResult.results)) {
          for (const product of searchResult.results) {
            // Only process card products, not sealed products or supplies
            if (this.isCardProduct(product)) {
              const card = this.normalizeProduct(product, game);
              if (card) {
                cards.push(card);
              }
            }
          }
        }
      }

      this.logger.debug(`Found ${cards.length} cards from TCGPlayer`);
      return cards;
    } catch (error) {
      this.logger.error(`TCGPlayer API error: ${error.message}`, error.stack);
      throw error;
    }
  }

  /**
   * Check if product is a card (not sealed product, supplies, bundles, etc.)
   * Filters out: sealed products, bundles, accessories, items without card numbers
   */
  private isCardProduct(product: TCGPlayerProduct): boolean {
    const attrs = product.customAttributes;

    // Must have a card number - this is the primary indicator
    if (!attrs || !attrs.number) {
      return false;
    }

    // Must have a card type (Character, Spell, Land, etc.)
    if (!attrs.cardType || !Array.isArray(attrs.cardType) || attrs.cardType.length === 0) {
      return false;
    }

    // Exclude sealed products
    if (product.sealed) {
      return false;
    }

    return true;
  }

  /**
   * Normalize TCGPlayer product to CardDefinition entity
   */
  private normalizeProduct(
    product: TCGPlayerProduct,
    game: GameType,
  ): Partial<CardDefinition> | null {
    try {
      const attrs = product.customAttributes;

      // Must have a card number
      if (!attrs.number) {
        return null;
      }

      return {
        externalId: `tcgplayer_${product.productId}`,
        game,
        name: product.productName,
        cardCode: attrs.number,
        setCode: this.extractSetCode(product.setName),
        setName: product.setName,
        type: attrs.cardType?.[0] || 'Unknown',
        subtype: attrs.subtypes?.[0],
        color: attrs.color?.[0],
        rarity: product.rarityName || attrs.rarityDbName,
        imageUrl: this.generateImageUrl(product, attrs as Record<string, unknown>),
      };
    } catch (error) {
      this.logger.error(`Failed to normalize product: ${error.message}`);
      return null;
    }
  }

  /**
   * Extract set code from set name (e.g., "Starter Deck 18" -> "SD18")
   */
  private extractSetCode(setName: string): string {
    // Try to extract from common patterns
    const match = setName.match(/(\w+)\s+(\d+)/);
    if (match) {
      const prefix = match[1].substring(0, 1).toUpperCase();
      return `${prefix}${match[2]}`;
    }

    // Fallback: use URL-safe version or abbreviation
    return setName
      .substring(0, 10)
      .toUpperCase()
      .replace(/\s+/g, '');
  }

  /**
   * Generate image URL for card (returns medium size by default)
   * TCGPlayer CDN format: https://tcgplayer-cdn.tcgplayer.com/product/{productId}_in_{width}x{height}.jpg
   */
  private generateImageUrl(
    product: TCGPlayerProduct,
    attrs: Record<string, unknown>,
  ): string {
    // Return medium size (400x400) as default for database storage
    return `https://tcgplayer-cdn.tcgplayer.com/product/${product.productId}_in_400x400.jpg`;
  }

  /**
   * Generate all image URL sizes for a product
   * Returns thumbnail, medium, large, and original sizes
   */
  generateImageUrls(productId: number): {
    thumbnail: string;
    medium: string;
    large: string;
    original: string;
  } {
    const baseUrl = 'https://tcgplayer-cdn.tcgplayer.com/product';
    return {
      thumbnail: `${baseUrl}/${productId}_in_200x200.jpg`,
      medium: `${baseUrl}/${productId}_in_400x400.jpg`,
      large: `${baseUrl}/${productId}_in_1000x1000.jpg`,
      original: `${baseUrl}/${productId}_in_1800x1800.jpg`,
    };
  }

  /**
   * Strip HTML tags from description
   */
  private stripHtmlTags(html?: string): string | undefined {
    if (!html) return undefined;
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .trim();
  }
}
