import type { UiLocale } from '../types/models';

/**
 * Single place to edit the app footer credit, developer name, and base year.
 */
export const FOOTER_CONFIG = {
  appName: 'Crystal Counter',
  baseYear: 2026,
  developerName: {
    en: 'Bhakti Gadhiya',
    hi: 'भक्ति गढ़िया',
    gu: 'ભક્તિ ગઢિયા',
  } satisfies Record<UiLocale, string>,
} as const;

export function getFooterYear(): number {
  return Math.max(FOOTER_CONFIG.baseYear, new Date().getFullYear());
}

export interface FooterTextParts {
  prefix: string;
  developerName: string;
  suffix: string;
}

export function getFooterCopy(locale: UiLocale): FooterTextParts {
  const year = getFooterYear();
  const app = FOOTER_CONFIG.appName;
  const name = FOOTER_CONFIG.developerName[locale];

  switch (locale) {
    case 'hi':
      return {
        prefix: `© ${year} ${app}. डेवलपर: `,
        developerName: name,
        suffix: '। सर्वाधिकार सुरक्षित।',
      };
    case 'gu':
      return {
        prefix: `© ${year} ${app}. ડેવલપર: `,
        developerName: name,
        suffix: '. સર્વ હક્ક અનામત.',
      };
    case 'en':
    default:
      return {
        prefix: `© ${year} ${app}. Developed by `,
        developerName: name,
        suffix: '. All rights reserved.',
      };
  }
}
