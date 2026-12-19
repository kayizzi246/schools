import { Injectable } from '@nestjs/common';
import { DEFAULT_SETTINGS, SITE_CONTENT_DEFAULTS, type SiteContent } from '@edu/shared';
import type { Prisma } from '@edu/db';
import { PrismaService } from '../prisma/prisma.service';

export type SettingKey = keyof typeof DEFAULT_SETTINGS;

/** Key/value settings (commission, featured slots…) with a 30-second in-memory cache. */
@Injectable()
export class SettingsService {
  /** Settings row with the website's words and contacts. */
  static readonly SITE = 'siteContent' as const;
  private cache: { at: number; values: Record<string, unknown> } | null = null;
  constructor(private readonly prisma: PrismaService) {}

  /** Words and contacts of the public website (saved ones over the defaults). */
  async siteContent(): Promise<SiteContent> {
    await this.all();
    return {
      ...SITE_CONTENT_DEFAULTS,
      ...(this.cache?.values[SettingsService.SITE] as Partial<SiteContent>),
    };
  }

  async all(): Promise<typeof DEFAULT_SETTINGS> {
    if (!this.cache || Date.now() - this.cache.at > 30_000) {
      const rows = await this.prisma.setting.findMany();
      this.cache = { at: Date.now(), values: Object.fromEntries(rows.map((r) => [r.key, r.value])) };
    }
    return { ...DEFAULT_SETTINGS, ...(this.cache.values as Partial<typeof DEFAULT_SETTINGS>) };
  }

  async get<K extends SettingKey>(
    key: K,
    fallback: (typeof DEFAULT_SETTINGS)[K],
  ): Promise<(typeof DEFAULT_SETTINGS)[K]> {
    const all = await this.all();
    return (all[key] ?? fallback) as (typeof DEFAULT_SETTINGS)[K];
  }

  async set(key: SettingKey | typeof SettingsService.SITE, value: unknown, userId: string) {
    await this.prisma.setting.upsert({
      where: { key },
      update: { value: value as Prisma.InputJsonValue, updatedBy: userId },
      create: { key, value: value as Prisma.InputJsonValue, updatedBy: userId },
    });
    this.cache = null;
  }
}
